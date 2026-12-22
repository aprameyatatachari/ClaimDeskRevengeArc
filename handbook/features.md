# ClaimDesk features

What each app does, why, and what was left out. Status: **Built** ships in this repo; **Later** is a deliberate cut.

## Research behind the list

- J.D. Power's 2026 U.S. Claims Digital Experience Study ranks four drivers of satisfaction: range of services, ease of use, clarity of information, and helpfulness. Its earlier studies found satisfaction is highest when the app is used to report the claim, submit photos, and receive updates.
- The same study found satisfaction drops for total-loss claims, so a repair-first flow fails those customers. ClaimDesk tells a theft or total-loss customer up front that a senior reviewer handles their claim, and why.
- J.D. Power's 2025 study: 52% of customers who rate their digital claim "poor" or "just OK" are likely to leave. The tracker is where that rating is earned.
- McKinsey recommends automated claim segmentation and digital status tracking. Indian motor insurers (Digit, ICICI Lombard) list claim number, policy, vehicle, filing date and incident type in the claim status view.
- Ops KPIs that recur across Curacel, Klipfolio, OpsDog and WTW: cycle time (benchmark 7–14 days for P&C), straight-through processing rate, backlog and aging, claims paid within SLA, fast-track ratio, and cycle time by stage rather than one average.

Sources: [J.D. Power 2026](https://www.jdpower.com/business/press-releases/2026-u-s-claims-digital-experience-study/), [J.D. Power 2025](https://www.jdpower.com/business/press-releases/2025-us-claims-digital-experience-study/), [McKinsey: Claims in the digital age](https://www.mckinsey.com/~/media/McKinsey/Industries/Financial%20Services/Our%20Insights/Claims%20in%20the%20digital%20age%20How%20insurers%20can%20get%20started/Claims-in-the-digital-age-How-insurers-can-get-started-final.pdf), [Digit claim status](https://www.godigit.com/motor-insurance/check-motor-claim-status-on-digit-app), [Curacel ops KPIs](https://www.curacel.co/post/insurance-operations-kpis-what-to-measure), [Klipfolio insurance dashboard](https://www.klipfolio.com/resources/dashboard-examples/business/insurance-dashboard), [OpsDog claims metrics](https://opsdog.com/resources/?p=2326), [Insightful: claims cycle time](https://www.insightful.io/blog/claims-cycle-time).

## Customer app (port 3000)

The customer is having a bad day. Every screen answers three questions: what is happening, what do you need from me, and what happens next.

| Feature                                                                                   | Why it matters                                                                                                                                   | Status |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| Sign in with policy number and registration, no password                                  | Nobody remembers a password after an accident. Both numbers are on the RC and the policy PDF.                                                    | Built  |
| "Right after an accident" checklist on the landing page                                   | Safety first, then photos, then the claim. Calms the first minute.                                                                               | Built  |
| Guided filing in short steps (what happened, garage, documents, estimate, photos, review) | Long forms are the top complaint in the brief. One decision per step.                                                                            | Built  |
| Plain-language claim types with the documents each one needs                              | The customer knows what to gather before they start.                                                                                             | Built  |
| Garage picker that puts the customer's city first and marks cashless network garages      | Cashless repair (M-8) is the biggest money difference the customer controls.                                                                     | Built  |
| Live payout preview with a line-by-line breakdown (depreciation, deductible, IDV cap)     | "Found out late that the payout is smaller than expected" is in the brief. Show it before they submit.                                           | Built  |
| Draft saved on the device as they type                                                    | A dropped connection or a closed tab must not lose the claim.                                                                                    | Built  |
| Damage photo upload with previews, size and type checks, and retry                        | Photos are required (PHOTOS document). Upload failures keep the claim and offer a retry.                                                         | Built  |
| Add photos and documents later from the tracker                                           | File first, gather paperwork later. Upload re-runs triage.                                                                                       | Built  |
| Status timeline with "what's happening / what we need / what's next"                      | The core of tracking. Removes the need to phone.                                                                                                 | Built  |
| No-claim bonus advisor: claim or keep your NCB, with both numbers side by side            | R6 lets the customer decide. A clear choice beats a surprise at renewal.                                                                         | Built  |
| Policy health card: cover left this year, what the NCB is worth, zero-dep claims left, renewal | Answers "how much cover do I have left?" before the customer starts a claim, using the same rules as the payout.                                  | Built  |
| Messages inbox (every notification the claim sent)                                        | One place for updates. Mirrors the outbox.                                                                                                       | Built  |
| Withdraw a claim                                                                          | The customer can change their mind and keep their NCB.                                                                                           | Built  |
| Take a claim back to edit within 10 minutes of filing                                     | A typo found right after sending shouldn't mean withdrawing and starting over. Only while nobody on the desk has touched it.                       | Built  |
| Expected time for the next step                                                           | Sets expectations from the SLA rules (72-hour reminders, 48-hour review).                                                                        | Built  |
| Glossary tips for IDV, deductible, depreciation and NCB                                   | Insurance words explained where they appear.                                                                                                     | Built  |
| Mobile-first layout, keyboard and screen-reader friendly                                  | Most claims are filed from a phone at the roadside.                                                                                              | Built  |
| Download the claim as a PDF | For the garage, a bank or the customer's own records. Built from the same view as the claim page, so it never holds anything internal. | Built  |
| Decision ETA on claims in review | "Decision likely around Thu 4 pm", from how long past reviews took. Quotes the 48-hour promise while there are fewer than 5 of them. | Built  |
| "Should I claim?" check without filing | Weighs a repair against the no-claim bonus it would cost, with the real policy, before anything is filed. | Built  |
| Roadside mode: safety steps, 112 and 1033, time and place saved in one tap, photos, nearby cashless garages | The facts that fade first are kept on the phone at the scene; the claim itself can wait until the customer is calmer. | Built  |
| Fill the estimate from a photo or PDF of the garage's quote | With an LLM key, a vision model reads it, including Hindi and PDFs, and the page says the file goes to an outside AI service. Without a key, or if the model fails, tesseract.js reads the photo on the phone. Checks the lines against the printed total and always asks the customer to check them. | Built  |
| Rate how a finished claim was handled | One question with an optional comment. Declined customers are asked too, so the average isn't flattered. | Built  |
| WhatsApp or SMS updates                                                                   | Needs a messaging provider. The outbox is ready for one.                                                                                         | Later  |
| Video self-inspection                                                                     | Text-only AI cannot read it; a human surveyor flow is a separate product.                                                                        | Later  |
| Filing assistant (Level 3, option 3A)                                                     | Some people would rather describe the accident than fill a form. It asks for what's missing and files only after they confirm. Needs an LLM key. | Built  |
| Rating the claim experience after settlement                                              | Useful once real customers exist.                                                                                                                | Later  |

## Ops app (port 3001)

The ops person is on claim number 200 of the day. Every screen answers: what needs me now, why did the engine decide this, and what can I do about it.

| Feature                                                                                               | Why it matters                                                                                                                                                        | Status |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Queue with saved views: Needs action, SLA risk, Docs pending, Senior review, All                      | Opens on the work that needs a human, not on everything.                                                                                                              | Built  |
| Filters by status, claim type, flag, network garage and search by claim, policy, registration or name | The filters an ops person actually uses.                                                                                                                              | Built  |
| Sort by age, payout or incident date; oldest first by default                                         | First in, first out unless a reviewer chooses otherwise.                                                                                                              | Built  |
| SLA badges on every row (time in status, breach)                                                      | 48 hours in review is the promise. Show it before it breaks.                                                                                                          | Built  |
| Engine decision card: the matched rule, the reason in words, and every rule checked before it         | "Can someone see why it did what it did?" is how Level 2 is judged.                                                                                                   | Built  |
| Payout breakdown per line, NCB at stake, zero-dep usage, IDV used this year                           | Everything needed to check the number without a calculator.                                                                                                           | Built  |
| Policy, vehicle, documents, photos, estimate and full audit history on one page                       | No tab-hopping.                                                                                                                                                       | Built  |
| Status change with guarded transitions, approval amount and rejection reason                          | Rejections and money need a human and a reason (D4.3, D4.4).                                                                                                          | Built  |
| Public message to the customer and private internal notes                                             | Two audiences, never mixed.                                                                                                                                           | Built  |
| Notification outbox per claim and across all claims                                                   | Shows exactly what the customer was told and when.                                                                                                                    | Built  |
| Run SLA job now, and reset demo data                                                                  | Demo and judging controls.                                                                                                                                            | Built  |
| Analytics page                                                                                        | See below.                                                                                                                                                            | Built  |
| Keyboard shortcuts in the queue (`/` search, `j`/`k` move, `Enter` open)                              | Speed on claim 200.                                                                                                                                                   | Built  |
| Ready-made messages per rule | Filled with the claim's own dates, documents and amounts. Never says an open claim may be refused, and never overwrites typed words. | Built  |
| Photo date check | Shows when the camera says each photo was taken and flags those from before the incident. A hint for the reviewer only: it changes no rule, and the customer never sees it. | Built  |
| Customer ratings on the claim and in analytics | Average, spread and the latest low scores, each linked to its claim. | Built  |
| Bulk actions                                                                                          | Risky with money; one claim at a time is safer for now.                                                                                                               | Later  |
| Reviewer copilot (Level 3, option 3B)                                                                 | Investigates a review claim with tools and proposes a decision, clause references and a draft message; the reviewer applies, edits or dismisses it. Needs an LLM key. | Built  |

### Analytics page

| Metric                                                                                            | What it tells the ops lead                                        |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Open claims, filed today, and backlog by status                                                   | Load right now.                                                   |
| Straight-through rate (claims the engine decided without a human: fast-tracked or docs requested) | How much the automation is carrying.                              |
| Fast-track ratio and average fast-track payout                                                    | Whether small claims skip the queue.                              |
| Claims in breach of SLA, and aging buckets (under 24h, 24–48h, over 48h, over 7 days)             | Where the next breach is coming from.                             |
| Average and median cycle time from filing to decision                                             | Speed, by stage rather than one number.                           |
| Estimated vs approved payout totals                                                               | Money exposure and leakage signals.                               |
| Rule hits (R1–R8) and flag frequency                                                              | Why claims land where they do; spikes point at fraud or bad data. |
| Claims by type and by garage, with network share                                                  | Where cashless coverage is missing.                               |
| Daily intake trend over 30 days                                                                   | Staffing.                                                         |
| NCB advisory outcomes (proceeded, withdrawn, waiting)                                             | Whether customers find the advice useful.                         |
| Document chase: reminders sent and auto-closures                                                  | How much paperwork chasing costs.                                 |

## Backend (port 8000)

| Feature                                                      | Status |
| ------------------------------------------------------------ | ------ |
| Part C contract: reset, file a claim, run SLA                | Built  |
| Pure-Python rules engine with a full decision trace (no LLM) | Built  |
| SQLite database seeded once, surviving restarts              | Built  |
| Audit trail on every change, in the same transaction         | Built  |
| Notification outbox                                          | Built  |
| Scheduled SLA job every 15 minutes                           | Built  |
| Photo storage in SQLite with type and size validation        | Built  |
| OpenAPI docs at `/docs`                                      | Built  |
