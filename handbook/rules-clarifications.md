# Rules clarifications (Part D)

The SureDrive rules (`docs/RULES.md`) and the brief (`docs/1-problem-statement.md`) leave several cases open. Each gap below was found by reading the rules against the data, then closed with one explicit decision. The rules engine in `backend/app/features/engine/` implements exactly these decisions, and every one has a unit test.

Where a clarification could change a result the judges' script checks, the decision keeps the published practice results unchanged (`python check_practice.py` still scores 7/7).

## D1. Dates and time

| # | Gap | Decision |
| --- | --- | --- |
| D1.1 | "Full months" is undefined when the registration day does not exist in the incident month (registered 31 Jan, incident 28 Feb). | A month completes on the registration day, or on the last day of the month when that day does not exist. 31 Jan to 28 Feb 2026 is 1 full month. |
| D1.2 | An incident before the first registration date gives a negative car age. | Rejected at the API boundary with `422`. |
| D1.3 | LATE_INTIMATION compares a timestamp (`reported_at`) with a date (`incident_date`). | Compare calendar dates only. Late when `reported_at.date() - incident_date > 7 days`. |
| D1.4 | EARLY_CLAIM "less than 15 days after start" is ambiguous about day zero. | Early when `0 <= incident_date - start_date < 15 days`. An incident before the start date is R1 (inactive), not early. |
| D1.5 | DUPLICATE_SUSPECTED "within 3 days" could be exclusive. | Inclusive: `abs(days) <= 3`. The claim never matches itself. |
| D1.6 | `reported_at` can be missing, before the incident, or in the future. | Missing: the server's current IST time. Before the incident date, or an incident date after `reported_at`: `422`. |
| D1.7 | `now` can be missing from `run-sla`. | Defaults to the current IST time. All timestamps are naive IST. |

## D2. Payout (Part A)

| # | Gap | Decision |
| --- | --- | --- |
| D2.1 | The order of deductible, cap and rounding is implied, not stated. | `clamp(sum(line × (1 − dep)) − 1000, 0, IDV)`, computed in exact decimals and rounded **once at the end**, half up. Lines are not rounded individually. |
| D2.2 | M-2 says total loss pays `IDV − deductible`, but the payout rule only says that for theft. | `TOTAL_LOSS_CANDIDATE` is a *candidate*, not a confirmed total loss. The estimate stays line-based (capped at IDV) and R4 sends it to a senior reviewer, who decides. Only theft uses `IDV − 1000` automatically. |
| D2.3 | Unknown `part_type` values (the seed theft claims use `total`). | Allowed types: `plastic`, `rubber`, `fibreglass`, `glass`, `paint`, `labour`, `metal`, `total`. `total` is only meaningful for theft and is ignored by the theft formula; on any other claim type it is rejected with `422`. Anything else is `422`. Matching is case-insensitive. |
| D2.4 | Zero or negative estimate amounts. | `amount_inr` must be a positive integer, otherwise `422`. An empty estimate is allowed (the garage may add lines later) and gives a payout of 0. |
| D2.5 | Which policy year counts for zero-dep (M-5) and which claims count. | The policy year containing the new claim's incident date. Count other claims on the same policy whose incident date is inside that year and whose status is `FAST_TRACK_APPROVED`, `APPROVED` or `SETTLED`. The claim being triaged never counts. |
| D2.6 | Does the 2-claim zero-dep limit include the current claim? | No. With 0 or 1 prior approved claims, zero-dep applies. With 2 or more, normal depreciation applies and `ZERO_DEP_EXHAUSTED` is set. |
| D2.7 | IDV is "the most the policy pays in a policy year", but the payout cap is per claim. | The per-claim estimate is capped at IDV as Part A says. The ops claim page also shows the IDV already used this policy year so a reviewer can catch an aggregate overrun. The engine does not reduce the estimate for it. |
| D2.8 | NCB at stake rounding. | `round_half_up(ncb_percent / 100 × base_od_premium_inr)`. |

## D3. Flags and triage (Part B)

| # | Gap | Decision |
| --- | --- | --- |
| D3.1 | Are B2 flags computed when R1 or R2 rejects the claim? | Yes. "Computed on every new claim" means every B2 flag is evaluated first. Rule flags (`POLICY_INACTIVE`, `EXCLUSION`, `NCB_ADVISORY`) are added only by the rule that matched. |
| D3.2 | `HIGH_VALUE` uses "estimated payout", but R1 and R2 set the payout to 0. | B2 flags use the policy-terms payout computed before triage. R1 and R2 then set `estimated_payable_inr` to 0. |
| D3.3 | Which `cause` values are exclusions. | `mechanical_breakdown`, `electrical_breakdown` and `wear_and_tear` (case-insensitive). Any other cause string is accepted and is not an exclusion. `cause` is not cross-checked against `claim_type`, because the seed data records theft with `cause: collision`. |
| D3.4 | Missing declarations. | Every declaration field is required. A missing one is `422`, never a silent "no exclusion". |
| D3.5 | R7 could fast-track a ₹0 payout (estimate ≤ ₹1,000, NCB 0). Approving ₹0 is meaningless to the customer. | R7 needs `0 < payout <= 25,000`. A ₹0 payout with no NCB at stake falls to R8 (manual review). |
| D3.6 | The garage is required for R7, but a theft claim has no repair. | `garage_id` is optional for theft and required for every other type. An unknown garage is `422`. |
| D3.7 | Unknown or duplicate document codes. | Codes are upper-cased and de-duplicated. Unknown codes are `422`. |
| D3.8 | The customer app says an uploaded photo *is* the PHOTOS document. | In the customer app, PHOTOS is ticked only by a saved upload. The contract endpoint trusts `documents_submitted` as sent, because the judges' script has no upload step. |
| D3.9 | The brief says a policy is identified by number **and** registration, but the contract only sends `policy_no`. | `reg_no` is optional on `POST /api/claims`. When present it must match the policy, otherwise `422`. The customer app always sends both. |
| D3.10 | `claim_id` is sent by the practice data but not by a real customer. | A supplied `claim_id` is kept; one already in the database is `409`. Without one, the server generates `CL-NNNN` above the highest existing number. |

## D4. After triage

The rules stop at the first decision. A real claim keeps moving, so these transitions are defined.

| # | Gap | Decision |
| --- | --- | --- |
| D4.1 | What happens after `CUSTOMER_CONFIRMATION_PENDING`? | The customer chooses. **Proceed:** triage re-runs with R6 skipped, so R7 or R8 decides. **Withdraw:** status `WITHDRAWN`, NCB kept, no payout. |
| D4.2 | What happens when the missing documents arrive? | Triage re-runs from R1 with the updated documents. `status_updated_at` resets and `reminders_sent` returns to 0. |
| D4.3 | Who confirms a rejection? | Only ops. `REJECT_RECOMMENDED` can move to `REJECTED` only with a written reason, which becomes the customer's message. The engine never sends a rejection. |
| D4.4 | What can ops approve? | `APPROVED` needs an approved amount between ₹1 and the IDV. An amount above the engine's estimate needs an internal note. |
| D4.5 | Which statuses are terminal? | `SETTLED`, `REJECTED`, `AUTO_CLOSED` and `WITHDRAWN`. Ops can reopen `AUTO_CLOSED` to `DOCS_PENDING` with a note; the others are final. |
| D4.6 | Which claims count as duplicates? | Every status except `REJECTED`, `AUTO_CLOSED` and `WITHDRAWN`. |
| D4.7 | A cashless repair (network garage) is settled between the garage and the insurer, so the customer may have no estimate. R3 would chase them for one and S2 would close the claim. | Rule R3b, after R3: a non-theft claim at a network garage with no estimate lines goes to `AWAITING_GARAGE_QUOTE`. The repair estimate is not a customer document for it, so it gets no reminders and never auto-closes. Ops enters the garage's quotation (`POST /api/ops/claims/{id}/garage-quote`), which counts as the estimate document, and triage re-runs from R1. A claim that already has lines follows R3 as before, so practice claim PC-2 still scores. |
| D4.8 | With no estimate lines the payout is ₹0, which reads as "nothing to pay" and triggers the NCB advice. | Without lines the payout is shown as pending, not ₹0, in both apps and the filing assistant, and no NCB warning is given until there are lines. |

## D5. SLA job (B5)

| # | Gap | Decision |
| --- | --- | --- |
| D5.1 | Could S1 and S2 both fire for one claim in one run? | No. Rules are checked against the state at the start of the run, and each claim gets at most one action per run. |
| D5.2 | S3 would page the ops lead again on every run. | One `SLA_BREACH` per stay in review. It re-arms when the status changes. A fresh reset re-arms every claim. |
| D5.3 | Does a reminder reset the S2 15-day clock? | No. S2 counts from `status_updated_at`; reminders only update `last_reminder_at`. |
| D5.4 | Boundary values. | "At least 72 hours" and "at least 15 days" are inclusive (`>=`). "More than 48 hours" is strict (`>`). |
| D5.5 | Schedule. | The backend runs the job every 15 minutes with the current IST time, and `POST /api/admin/run-sla` runs it on demand with a given `now`. |

## D6. Brief (problem statement)

| # | Gap | Decision |
| --- | --- | --- |
| D6.1 | "Data survives a restart" and "reset restores the seed" pull in different directions. | The database is created from the seed only when it does not exist. Reset is explicit (`POST /api/admin/reset`, or the button in the ops app). |
| D6.2 | Reset could be called by anyone. | Reset and run-sla are enabled only when `CLAIMDESK_DEMO_MODE=true` (the default for local runs). |
| D6.3 | Customer tracking has no authentication. | The customer signs in with policy number and registration. The session is a signed, short-lived cookie scoped to that policy; it can read only that policy's claims. |
| D6.4 | Level 3 needs a PO go-ahead that this rebuild cannot get. | Level 3 is out of scope for this build. Levels 1 and 2 come first, as the brief recommends. |
| D6.5 | The brief names `02-rules` and `2-student-kit/`, but the files in this repo are `docs/RULES.md` and `docs/`. | Same documents. Paths in this repo win. |
