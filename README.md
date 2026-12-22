# ClaimDesk: motor claims that show the money before you file

ClaimDesk handles own-damage motor insurance claims from both sides. Customers file a claim in five short steps and see their payout worked out line by line before they send it. Ops staff get a queue that shows which claims need a person, each claim's rule trace, and an analytics page for SLA health and automation.

All policies, garages and claims are synthetic demo data.

## Run it (3 commands or fewer)

You need Node.js 20.19+ and [uv](https://docs.astral.sh/uv/).

```bash
git clone https://github.com/aprameyatatachari/ClaimDeskRevengeArc.git
cd ClaimDeskRevengeArc
npm start
```

`npm start` installs the frontend workspace and the Python environment, then runs all three services.

On Windows you can instead double-click **`start.bat`** (or run `.\start.bat` from the repo folder). It does the same thing in one window. It also checks that Node.js and uv are installed, prints the three addresses and opens both apps in your browser once they are up. Press Ctrl+C in that window to stop everything. Set `CLAIMDESK_NO_BROWSER=1` to skip opening the browser. To stop every ClaimDesk service, including ones left running from an older start or another window, double-click **`stop.bat`**; `stop.bat /list` only shows what it would stop. The database is created and seeded on first start. Backend settings are documented in [`backend/.env.example`](backend/.env.example); the defaults work as they are.

To turn on the AI features (the ops reviewer copilot, the customer filing assistant and the quote reader), put a Groq API key from https://console.groq.com/keys in `backend/.env`:

```bash
CLAIMDESK_LLM_API_KEY=your-groq-key
```

Without a key everything else works and both apps hide the agents. Any OpenAI-compatible endpoint works too: set `CLAIMDESK_LLM_BASE_URL` and `CLAIMDESK_LLM_MODEL`.

With a key, a photo or PDF of a garage's quote is sent through the backend to `CLAIMDESK_LLM_VISION_MODEL` (Groq's `qwen/qwen3.8-27b` by default), which copes with things the in-browser reader can't, such as Hindi and tilted photos. If that call fails, the customer's browser reads the photo instead. Without a key the browser always does, and photos never leave the device. PDFs need the model. Set `CLAIMDESK_LLM_VISION_MODEL=` to keep the agents but always read quotes in the browser. On an endpoint other than Groq, name a model that accepts images to turn this on.

| Part         | URL                                        | Code                    |
| ------------ | ------------------------------------------ | ----------------------- |
| Customer app | http://localhost:3000                      | [`customer/`](customer) |
| Ops app      | http://localhost:3001                      | [`ops/`](ops)           |
| Backend API  | http://localhost:8000 (OpenAPI at `/docs`) | [`backend/`](backend)   |

To sign in to the ops app, click one of the demo staff accounts on its sign-in screen. All three use the password `claimdesk-demo`:

| Account                 | Role       | Can                                                                      |
| ----------------------- | ---------- | ------------------------------------------------------------------------ |
| `ops@claimdesk.test`    | Ops        | Work the queue, request documents, message customers, escalate           |
| `senior@claimdesk.test` | Senior ops | Everything ops can, plus approve, reject and enter amounts and estimates |
| `admin@claimdesk.test`  | Admin      | Everything senior ops can, plus policies, garages and customer accounts  |

Demo accounts exist only in demo mode. With `CLAIMDESK_DEMO_MODE=false`, set `CLAIMDESK_ADMIN_EMAIL` and `CLAIMDESK_ADMIN_PASSWORD` to create the first administrator on start.

To sign in to the customer app, tap one of the demo accounts on the sign-in screen, for example `neha@demo.claimdesk.test` (password `claimdesk-demo`). To try creating an account, use a policy no demo account holds, such as `MP-1001` / `KA-01-AB-1234`. The demo data has 29 policies, from a ₹1.6 lakh Alto K10 to a ₹1.75 crore Porsche 911, including seven two-wheelers (scooters, an EV and superbikes), and 28 garages across 13 cities.

Other commands, run from the repo root: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run format`. Backend: `uv --directory backend run pytest`, `uv --directory backend run ruff check .`, `uv --directory backend run mypy`.

### Fill the queue with dummy claims

With the backend running, this creates dummy customer accounts on free kit policies and files claims from them, spread so every triage rule (R1 to R8) gets used:

```bash
cd backend
uv run python -m scripts.seed_dummy_claims --accounts 12 --claims 36
```

- Each account registers one policy with its real registration, so a fresh database has room for 24 accounts (the other 5 policies belong to demo accounts). Reset the demo data (`POST /api/admin/reset`) to free them again.
- The claims use only synthetic kit data: realistic estimates, kit garages, a generated damage photo, and amounts aimed at each rule's threshold (fast track, NCB advisory, high value, total loss, late or early intimation, duplicates, exclusions, missing documents, cashless garage quotes, policy out of force).
- Every account gets a random test password. Emails use the reserved `dummy.claimdesk.test` domain. Both are appended to `backend/var/dummy-accounts.csv`, which git ignores, so you can sign in to the customer app as any of them.
- To see how the engine routed each claim next to the plan, give the script an ops account's password, for example the demo one: `CLAIMDESK_OPS_PASSWORD=claimdesk-demo uv run python -m scripts.seed_dummy_claims` (PowerShell: `$env:CLAIMDESK_OPS_PASSWORD = "claimdesk-demo"` first).
- `--dry-run` prints the plan without calling the backend. `--seed` makes the claim mix reproducible. `--base-url` points at another backend. `--help` lists every option.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    C["Customer app<br/>React + Vite :3000"]
    O["Ops app<br/>React + Vite :3001"]
  end
  subgraph API["Backend :8000 (FastAPI)"]
    R["Routes<br/>contract · customer · ops · admin"]
    E["Rules engine<br/>payout · flags · triage R1–R8 · SLA S1–S3<br/>(pure functions)"]
    J["SLA job<br/>every 15 min + on demand"]
    A["Agents<br/>reviewer copilot · filing assistant<br/>tool loop"]
    DB[("SQLite<br/>claims · events · outbox · photos<br/>agent conversations")]
  end
  LLM["Groq<br/>OpenAI-compatible API"]
  C -- "/api via Vite proxy<br/>signed session cookie" --> R
  O -- "/api via Vite proxy" --> R
  R --> E
  J --> E
  R --> DB
  J --> DB
  R --> A
  A -- "tools: claim, policy, history,<br/>payout, flags, rules, file claim" --> E
  A --> DB
  A -- "chat completions + tool calls" --> LLM
  S["shared/<br/>tokens · formatting · API types"] -.-> C
  S -.-> O
```

- **Three services.** The customer app, the ops app and one backend. Both apps need the same claims, so they share one API and one database. The backend is split by feature (`engine`, `claims`, `sla`, `analytics`, `admin`, `photos`, `customer_session`) rather than into separate network services, because splitting one small database across services would add network hops without isolating anything.
- **The rules engine is pure.** It never touches the database or the clock, so every rule in `docs/RULES.md` is unit-tested directly. Routes load data, call the engine, and save the result.
- **Each app proxies `/api`** to the backend, so the customer session cookie stays first-party and no CORS setup is needed in development.
- **Rule questions the brief left open** were settled in [`handbook/rules-clarifications.md`](handbook/rules-clarifications.md), with one decision per gap (D1.1 to D6.5).

## API documentation

Base URL: `http://localhost:8000`. All bodies are JSON unless noted. Times are IST without a timezone suffix (`2026-12-01T20:00:00`). Errors come back as `{"detail": "<message>"}` with status 401, 403, 404, 409 or 422; validation errors use FastAPI's list form.

### Contract (judging) endpoints

#### `POST /api/claims`

- **What it does:** files one claim and runs triage on it.
- **Request body:** a claim shaped like an entry in `practice_claims.json`: `claim_id` (optional; generated as `CL-NNNN` if missing, 409 if it already exists), `policy_no`, `reg_no` (optional, checked if sent), `claim_type` (`accident` | `theft` | `flood` | `glass`), `incident_date`, `reported_at` (optional, defaults to now), `garage_id` (optional for theft only), `description`, `declarations {driver_had_valid_licence, alcohol_involved, commercial_use, cause}`, `documents_submitted[]`, `estimate[] {item, part_type, amount_inr}`.
- **Response (201):** `claim_id, status, flags, estimated_payable_inr, missing_documents, notifications, matched_rule, reason`.
- **Example:** posting practice claim `PC-1` (MP-1006, plastic bumper ₹7,000, paint ₹3,000, labour ₹2,000, all documents) returns
  ```json
  {
    "claim_id": "PC-1",
    "status": "FAST_TRACK_APPROVED",
    "flags": [],
    "estimated_payable_inr": 6750,
    "missing_documents": [],
    "notifications": ["ACK", "APPROVED"],
    "matched_rule": "R7",
    "reason": "R7: Payout ₹6,750 <= ₹25,000, network garage: fast track."
  }
  ```

#### `POST /api/admin/reset`

- **What it does:** deletes everything and reloads the seed claims. Demo mode only (403 otherwise).
- **Request body:** none.
- **Response:** `{"ok": true, "claims": 13}`.
- **Example:** `curl -X POST localhost:8000/api/admin/reset`

#### `POST /api/admin/run-sla`

- **What it does:** runs reminders (S1), auto-close (S2) and breach alerts (S3) once, as of `now`. Demo mode only.
- **Request body:** `{"now": "2026-12-12T18:00:00"}`, or `{}` for the current time.
- **Response:** `{"now": "...", "actions": [{"claim_id", "action", "reason"}]}`, sorted by claim.
- **Example:** after a reset, `now = 2026-12-12T18:00:00` returns `CL-0111 REMINDER_SENT`, `CL-0113 AUTO_CLOSED` and `CL-0115 SLA_BREACH`.

### Reference data

#### `GET /api/health`

- **What it does:** liveness check. **Response:** `{"status": "ok"}`.

#### `GET /api/garages`

- **What it does:** every garage that takes new claims. Garages an admin removed are left out. **Response:** `[{"garage_id": "G-01", "name": "Silk Board Motors", "city": "Bengaluru", "network": true}, ...]`.

#### `GET /api/meta`

- **What it does:** the vocabulary forms and filters need.
- **Response:** `{"claim_types": [...], "required_documents": {"accident": ["RC","DRIVING_LICENCE","REPAIR_ESTIMATE","PHOTOS"], ...}, "document_names": {...}, "part_types": [...], "statuses": [...]}`.

### Customer endpoints

Customers have accounts with an email and password. An account holds one or more policies; a policy can be on one account only. The `claimdesk_session` cookie (signed, two hours) names the account and the policy it is looking at. The endpoints below need it and return 401 without it. A customer only sees claims on the policy they are looking at; other claim IDs return 404.

#### `POST /api/customer/register`

- **What it does:** creates an account and signs it in. The policy number and registration together prove the policy is theirs. Spaces, dashes and letter case in the registration don't matter.
- **Request body:** `{"full_name": "Rahul Verma", "email": "rahul@example.com", "password": "at-least-10-chars", "policy_no": "MP-1001", "reg_no": "KA-01-AB-1234"}`.
- **Response:** 201 with the session (below). 404 if the numbers don't match, 409 if the policy or email is already on an account, 422 for a password under 10 characters or an invalid email.

#### `POST /api/customer/session`

- **What it does:** signs in with email and password and opens the account's first policy. Same lockout rules as staff sign-in.
- **Request body:** `{"email": "neha@demo.claimdesk.test", "password": "claimdesk-demo"}`.
- **Response:** `{"account": {user_id, email, full_name}, "policy": {policy_no, holder_first_name, city, vehicle, idv_inr, start_date, end_date, zero_dep_addon, ncb_percent, base_od_premium_inr}, "policies": [{policy_no, make_model, reg_no}], "ncb_at_stake_inr": 4000}` and sets the cookie. 401 if the email and password don't match.

#### `GET /api/customer/session`

- **What it does:** returns the session in the same shape. 401 if nobody is signed in.

#### `PUT /api/customer/session/policy` · `POST /api/customer/policies`

- **What they do:** switch to another policy on the account (`{"policy_no"}`, 404 if it isn't theirs), or add a policy with `{"policy_no", "reg_no"}` and switch to it (201; 404 or 409 as for register).

#### `DELETE /api/customer/session`

- **What it does:** signs out. **Response:** 204.

#### `GET /api/customer/claims`

- **What it does:** lists the policy's claims, newest first.
- **Response:** `[{claim_id, claim_type, incident_date, reported_at, status, status_label, estimated_payable_inr, approved_amount_inr, garage, next_action {owner, title, detail, due_at}, ...}]`. `status` is a customer status (`needs_documents`, `under_review`, `decision_needed`, `approved`, `settled`, `rejected`, `closed`, `withdrawn`). Internal states such as `REJECT_RECOMMENDED` show as `under_review`, and the amounts are null while a claim is under review.

#### `POST /api/customer/estimate-preview`

- **What it does:** prices an estimate while the customer types. Nothing is saved.
- **Request body:** `{"claim_type": "accident", "incident_date": "2026-12-12", "estimate": [{"item": "Front bumper", "part_type": "metal", "amount_inr": 12000}]}`.
- **Response:** `{"payout": {method, car_age_months, zero_dep_applied, lines[], gross_estimate_inr, after_depreciation_inr, deductible_inr, idv_inr, capped_at_idv, payout_inr}, "ncb_at_stake_inr": 4000, "ncb_advisory": false, "policy_active": true}`.

#### `POST /api/customer/claims`

- **What it does:** files a claim and its photos in one request, so nothing is half-saved. **Multipart form.**
- **Request body:** field `claim` holds the claim as a JSON string, in the same shape as `POST /api/claims` but without `claim_id`, `policy_no` or `reported_at`. Zero or more `files` fields carry JPEG, PNG or WebP photos (at most 10, 5 MB each). `PHOTOS` counts as submitted only when a photo is actually uploaded. Optional `ncb_acknowledged` (default `false`): `true` means the customer was warned before sending that the payout is less than the NCB at stake and chose to claim anyway, so triage skips the NCB advisory.
- **Response (201):** the claim detail (see below).
- **Example:** `curl -b cookies.txt -F 'claim={"claim_type":"glass",...}' -F files=@crack.jpg localhost:8000/api/customer/claims`

#### `GET /api/customer/claims/{claim_id}`

- **What it does:** returns one claim with everything the customer may see.
- **Response:** the summary fields plus `documents {required, submitted, missing}`, `estimate[]`, `payout` (null while under review), `photos[] {photo_id, filename, url, ...}`, `timeline[] {at, event_type, message}`, `messages[] {at, template, message}`, `can_upload`, `can_withdraw`, `needs_ncb_decision`.

#### `POST /api/customer/claims/{claim_id}/photos`

- **What it does:** adds photos to an open claim. **Multipart** `files`. **Response:** the claim detail. When this completes the documents, the claim is triaged again (D4.2).

#### `POST /api/customer/claims/{claim_id}/documents`

- **What it does:** marks paper documents as sent. **Request body:** `{"documents": ["REPAIR_ESTIMATE"]}`. **Response:** the claim detail.

#### `POST /api/customer/claims/{claim_id}/ncb-decision`

- **What it does:** answers the NCB advisory. `proceed` re-runs triage without R6, and `withdraw` closes the claim as `WITHDRAWN`. **Request body:** `{"choice": "proceed" | "withdraw"}`. **Response:** the claim detail. 409 if the claim isn't waiting on that choice.

#### `POST /api/customer/claims/{claim_id}/withdraw`

- **What it does:** withdraws an open claim. **Response:** the claim detail. 409 if the claim is already closed.

#### `GET /api/customer/claims/{claim_id}/photos/{photo_id}`

- **What it does:** returns the photo bytes with their content type.

### Ops endpoints

Every `/api/ops/*` endpoint needs a staff session (401 without one). Staff roles form a ladder: `ops` < `senior_ops` < `admin`; each role can do everything below it.

#### `POST /api/staff/session`

- **What it does:** signs a staff member in with email and password and sets an HTTP-only session cookie (8 hours by default).
- **Request body:** `{"email": "ops@claimdesk.test", "password": "claimdesk-demo"}`.
- **Rules:** a wrong email and a wrong password get the same 401. Five wrong passwords in a row lock the account for 15 minutes.
- **Response:** `{user_id, email, full_name, role}`.

#### `GET /api/staff/session` · `DELETE /api/staff/session`

- **What they do:** return the signed-in staff member (401 if none), or sign out (204).

#### `GET /api/ops/claims`

- **What it does:** the work queue.
- **Query:** `view` = `all` (default) | `needs_action` | `sla_risk` | `docs_pending` | `garage_quote` | `senior_review` | `decision_needed` | `closed` | `all`. Optional filters: `q` (claim, policy, name or registration), `status`, `claim_type`, `flag`, `network` (`true`/`false`). Sort with `sort` = `reported_at` | `status_updated_at` | `estimated_payable_inr` | `incident_date` and `order` = `asc` | `desc`.
- **Response:** `{"claims": [{claim_id, status, flags, missing_documents, holder_first_name, city, make_model, reg_no, garage, next_action_owner, matched_rule, reason, sla {state, hours_in_status, deadline}, ...}], "counts": {"needs_action": 2, ...}, "total": 2, "generated_at": "..."}`.
- **Example:** `curl 'localhost:8000/api/ops/claims?view=sla_risk&sort=status_updated_at'`

#### `GET /api/ops/claims/{claim_id}`

- **What it does:** returns the full claim for review.
- **Response:** the queue row plus `can_decide` (true for senior ops and admin), `policy`, `declarations`, `documents`, `estimate`, `decision {status, flags, matched_rule, reason, payout, rule_trace[]}`, `photos`, `history[] {at, actor, event_type, from_status, to_status, public_message, internal_note}`, `notifications[]`, `reminders_sent`, `idv_used_this_year_inr`, `allowed_transitions[]`, `customer_view`.

#### `PATCH /api/ops/claims/{claim_id}`

- **What it does:** changes status, approves an amount, asks for documents, messages the customer or adds a note. Any mix of these is allowed.
- **Request body:** `{"status"?, "approved_amount_inr"?, "requested_documents"?, "public_message"?, "internal_note"?, "escalation_tag"?}`.
- **Rules:**
  - Only the moves in `allowed_transitions` are accepted (409 otherwise). The list only holds the moves the signed-in role may make.
  - `APPROVED`, `REJECTED`, `SETTLED` and any `approved_amount_inr` need senior ops or admin (403 for ops).
  - `SENIOR_REVIEW` needs an `escalation_tag`: `READY_TO_APPROVE`, `RECOMMEND_REJECTION`, `HIGH_VALUE`, `SUSPECTED_FRAUD`, `COVERAGE_QUESTION` or `OTHER` (which also needs an `internal_note`). The tag shows on the queue row until the claim leaves senior review.
  - `DOCS_PENDING` needs `requested_documents`.
  - `REJECTED` needs a `public_message` as the reason.
  - `APPROVED` needs an amount from ₹1 up to the IDV, and an `internal_note` if the amount is above the estimate.
- **Response:** the updated full claim.
- **Example:** `{"status": "APPROVED", "approved_amount_inr": 21600, "public_message": "Approved after the survey."}`

#### `POST /api/ops/claims/{claim_id}/garage-quote`

- **What it does:** enters the partner garage's quotation for a cashless claim waiting in `AWAITING_GARAGE_QUOTE`, then re-runs triage.
- **Request body:** `{"estimate": [{"item", "part_type", "amount_inr"}]}`, 1 to 50 lines.
- **Rules:** senior ops or admin only (403 for ops). 409 unless the claim is in `AWAITING_GARAGE_QUOTE`. The quotation also counts as the repair estimate document.
- **Response:** the updated full claim.

#### `GET /api/ops/claims/{claim_id}/photos/{photo_id}`

- **What it does:** returns the photo bytes, for ops.

#### `GET /api/ops/notifications?limit=100`

- **What it does:** returns the global outbox, newest first (`limit` 1–500). **Response:** `[{notification_id, claim_id, at, recipient: "customer" | "ops_lead", template, message}]`.

#### `GET /api/ops/analytics`

- **What it does:** returns the ops lead's numbers. **Response:**
  - `load`: totals, open claims, intake today and in the last 7 days, and counts by status and type.
  - `automation`: straight-through and fast-track rates, and the average fast-track payout.
  - `sla`: claims in review, current breaches with their IDs, alerts sent, and aging buckets.
  - `cycle_time`: average and median days to the first decision.
  - `money`: open exposure, approved, settled.
  - `rules`, `flags`: counts per rule and per flag.
  - `garages`: claims per garage and the network share.
  - `intake`: claims per day for the last 30 days.
  - `ncb_advisory`, `document_chase`: how those two flows are going.

### Admin endpoints

All need a staff session with the admin role: 401 without a session, 403 for ops and senior ops. Bodies are validated; a bad field returns 422.

#### `GET /api/admin/policies` · `POST /api/admin/policies`

- **What it does:** lists every policy with its claim count and the account holding it (`claims`, `account: {user_id, email} | null`), or issues a new one. The server assigns the next number in the `MP-1001` series.
- **Request body (POST):** `{holder_first_name, city, make_model, reg_no, first_registration_date, idv_inr, start_date, end_date, zero_dep_addon, ncb_percent, base_od_premium_inr}`. `ncb_percent` must be on the ladder 0, 20, 25, 35, 45, 50; the policy must end after it starts; the car must be registered before it starts. **Response:** 201 with the policy row.

#### `PUT /api/admin/policies/{policy_no}` · `DELETE /api/admin/policies/{policy_no}`

- **What it does:** replaces a policy's terms (same body as POST), or deletes it. Claims already decided keep their decision. Delete returns 409 if the policy has claims, or if it is the only policy on a customer account.

#### `GET /api/admin/garages` · `POST /api/admin/garages`

- **What it does:** lists every garage, removed ones included, with `active` and a claim count; or adds one as the next `G-NN`. **Request body (POST):** `{name, city, network}`.

#### `PUT /api/admin/garages/{garage_id}` · `DELETE /api/admin/garages/{garage_id}`

- **What it does:** edits a garage (`{name, city, network, active}`; `active: true` brings a removed garage back), or removes it. A garage no claim has used is deleted; one with claims is switched off so old claims keep showing it. Filing a new claim with a removed garage returns 422. **Response (DELETE):** `{"garage_id": "G-01", "deleted": false}`.

#### `GET /api/admin/customers` · `POST /api/admin/customers`

- **What it does:** lists customer accounts (`{user_id, email, full_name, is_active, is_locked, created_at, policy_nos}`; never the password hash), or opens one. **Request body (POST):** `{full_name, email, password, policy_nos}`, with at least one policy. 409 if the email is taken or a policy is on another account.

#### `PATCH /api/admin/customers/{user_id}` · `DELETE /api/admin/customers/{user_id}`

- **What it does:** changes any of `{full_name, email, is_active, password}`, or deletes the account (its policies and claims stay). Setting `password` is the reset for a forgotten one; a reset or switching the account back on also clears a sign-in lock.

#### `POST /api/admin/customers/{user_id}/policies` · `DELETE /api/admin/customers/{user_id}/policies/{policy_no}`

- **What it does:** puts a policy on the account (`{policy_no}`; 409 if another account holds it) or takes one off (409 for the account's last policy). **Response:** the updated account.

### Agent endpoints

Both agents need `CLAIMDESK_LLM_API_KEY`; without it these return 503. A failed model call returns 502 and changes nothing.

#### `GET /api/agents/status`

- **What it does:** says whether the agents are on. `reads_quotes` says whether the server can read photos and PDFs of quotes. **Response:** `{"enabled": true, "model": "openai/gpt-oss-120b", "reads_quotes": true}`.

#### `POST /api/customer/quote-scan`

- **What it does:** reads a photo or PDF of a garage's quote into estimate lines with the vision model. Needs a customer session. The file is not stored, and nothing about a claim changes. Lines that aren't usable (no name, no positive amount) are left out.
- **Request body:** multipart field `file`: one JPEG, PNG, WebP or PDF up to 10 MB. Only the first 3 pages of a PDF are read; `unread_pages` counts the rest.
- **Response:** `{"lines": [{"item": "Rear bumper", "part_type": "plastic", "amount_inr": 6200}], "printed_totals": [6200, 7316], "unread_pages": 0}`. 422 if the file can't be opened, 502 if the model fails, 503 if no vision model is set.
- **Example:** `curl -b cookies.txt -F file=@quote.pdf localhost:8000/api/customer/quote-scan`

#### `POST /api/ops/claims/{claim_id}/copilot`

- **What it does:** the reviewer copilot investigates a claim in `MANUAL_REVIEW` or `SENIOR_REVIEW` and proposes a decision. The claim does not change.
- **Request body:** `{"instruction": "optional note for the copilot"}`.
- **Response:** `{conversation_id, claim_id, recommendation, outcome, transcript[], tool_calls[], updated_at}`. `recommendation` is `{decision, status, approved_amount_inr, requested_documents[], reasons[], clause_refs[], customer_message, internal_note}` or null. 409 if the claim isn't in review.
- **Example:** `curl -X POST localhost:8000/api/ops/claims/CL-0115/copilot -H 'Content-Type: application/json' -d '{}'`

#### `GET /api/ops/claims/{claim_id}/copilot`

- **What it does:** the latest review of the claim, or `null`.

#### `POST /api/ops/copilot/{conversation_id}/messages`

- **What it does:** asks the copilot a follow-up. **Request body:** `{"message": "Why the FIR?"}`. **Response:** the review, as above.

#### `POST /api/ops/copilot/{conversation_id}/outcome`

- **What it does:** records what the reviewer did with the recommendation. **Request body:** `{"outcome": "applied" | "edited" | "dismissed"}`. **Response:** the review. 409 if there is no recommendation or it already has an outcome.

#### `POST /api/customer/assistant/messages`

- **What it does:** one message to the filing assistant, scoped to the signed-in policy. Omit `conversation_id` to start a chat.
- **Request body:** `{"conversation_id": null, "message": "Someone hit my rear bumper last night"}`.
- **Response:** `{conversation_id, reply, tool_calls[], filed_claim_id}`. Each tool call is `{name, arguments, result, ok}`.
- **Example:** `curl -b cookies.txt -X POST localhost:8000/api/customer/assistant/messages -H 'Content-Type: application/json' -d '{"message":"My windscreen cracked"}'`

## Level 3 option chosen: both agents

- **3B, reviewer copilot (ops).** On a claim in review, the copilot calls `get_claim`, `get_policy`, `get_claim_history`, `calculate_payout`, `check_flags` and `get_rules`, then `submit_recommendation` with a decision, reasons, clause ids (M-6, R5, D3.2) and a draft customer message. It can't submit until it has looked up the policy, claim history, payout and flags. The reviewer can use it to fill the action panel, edit it, or dismiss it. Nothing changes until they press the action panel's own button. The audit trail records the proposal and what the reviewer did with it.
- **3A, filing assistant (customer).** The customer describes the incident in their own words. The assistant asks everything it needs in one reply, one question per line starting `Q:`; the chat shows the questions one at a time and sends the answers back together, so a round costs one model call. It asks for the three declarations (never assumed), never asks for an estimate at a cashless partner garage, estimates the payout (or says it's pending when there are no estimate lines), warns when claiming costs more than the no-claim bonus, shows a summary, and calls `file_claim` only after the customer says yes. It files through the same service as the claim form. Photos still go on the claim page.
- **Guardrails.** Both act only through their tools and never touch the database directly. Every tool call is stored with the conversation and shown in the UI. Neither can approve money or reject a claim: the copilot only proposes, and a filed claim goes through the normal rules engine. Tool errors go back to the model so it can correct itself or tell the person; a model failure changes nothing.
- **Model.** `openai/gpt-oss-120b` on Groq through its OpenAI-compatible endpoint, called with a small `httpx` loop rather than an SDK, so any compatible gateway works. Assistant messages are stored and sent back unchanged, so provider-specific fields survive the tool loop. Busy or rate-limited calls are retried twice, waiting as long as the provider's `retry-after` asks (up to 30 seconds). Groq's free tier allows about 8,000 tokens a minute, roughly three agent steps, so a long turn can pause while it waits.

## Features

The researched customer and ops feature list, with what is built and what is left for later, is in [`handbook/features.md`](handbook/features.md). The main ones:

- **Customer:**
  - a landing page for signed-out visitors that explains the product and lets them try the payout sums on example claims
  - email-and-password accounts holding one or more policies, proved once with the policy and registration numbers
  - an accident checklist
  - a guided five-step claim form with a live payout receipt and a draft saved on the device
  - a city-first garage picker with cashless badges
  - photo upload with previews
  - a claim page that says whose turn it is and by when
  - adding missing documents later
  - the NCB advisor's choice between claiming and keeping the bonus, and a warning before sending when claiming costs more than it pays
  - a filing assistant: describe what happened in your own words and it files the claim after you confirm
  - timeline and messages, withdraw, and plain-language tips for IDV, NCB, deductible and depreciation
- **Ops:**
  - saved views with counts, filters and search
  - `/`, `j`, `k` and Enter shortcuts
  - SLA badges
  - the engine decision with the full rule trace
  - payout maths with NCB, zero-dep and IDV-used context
  - guarded status changes, public messages versus internal notes, and per-claim and global outboxes
  - Run SLA and Reset demo buttons
  - a reviewer copilot that proposes a decision with clause references and a draft message, with every tool call visible
- **Admin** (admins only, in the ops app under Admin):
  - issue, edit and delete policies
  - add, edit, remove and bring back garages
  - open customer accounts, edit them, switch them off, reset passwords, and move policies between accounts
- **Analytics:** load, SLA aging and breaches, automation rates, cycle time, money, rules, flags, garages, intake, the NCB advisor and the document chase.

## What's done, what isn't

- [x] Level 1: filing, triage rules R1–R8, payout, SLA S1–S3, the customer and ops apps
- [x] Level 2: `python docs/check_practice.py http://localhost:8000` gives **7/7**
- [x] Level 3: both agents (see above)
- [x] Tests:
  - backend: 467 pytest tests (engine, API, SLA, agents with a scripted model)
  - frontend: 336 Vitest + Testing Library tests across `shared`, `customer` and `ops`
- [x] Lint and type checks: ruff and mypy strict (backend), oxlint with `@shadcn/lint` registered, and strict TypeScript (frontend)
- [x] **Ops sign-in.** Staff sign in with email and password and get one of three roles (ops, senior ops, admin).
- [x] **Admin console.** Admins manage policies, garages and customer accounts from the ops app.
- [ ] **SSO and HTTPS-only cookies.** Staff passwords live in ClaimDesk; real use needs company SSO, and session cookies marked `Secure` behind HTTPS.
- [ ] **Real messaging.** Messages go to an outbox table; nothing is sent by SMS, email or WhatsApp.
- [ ] **`@shadcn/lint` rules.** The plugin is registered but no rules are enabled yet. Choosing what the design system allows is still open.
- [ ] **Later customer features** are listed in `handbook/features.md` (for example OTP sign-in, payment tracking, Hindi).
