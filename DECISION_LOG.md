# Decision log

One line per real choice, with the time (IST): "HH:MM: I chose X over Y because Z." This log covers the rebuild started on 14 Dec 2026.

- 19:15: I chose one FastAPI backend organised by feature over separate backend services because both apps must share one database, and splitting writes across services would add network hops without separating any data.
- 19:15: I chose SQLite with photos stored as blobs over files on disk because a claim, its photos and its audit event then commit in one transaction, and reset removes everything at once.
- 19:15: I chose to keep the rules engine as pure functions with no database access over a service that queries as it goes because pure functions are easy to test against every edge case in Part D.
- 19:15: I chose to compute B2 flags before triage over computing them from the final payable amount because the rules say flags are computed on every claim, and a rejected ₹2 lakh claim is still high value to a reviewer.
- 19:15: I chose to treat a total-loss candidate as a senior-review case with a line-based estimate over paying `IDV − ₹1,000` because the flag is a candidate, not a confirmed total loss.
- 19:15: I chose to send ₹0 payouts to manual review over fast-tracking them because approving nothing tells the customer nothing.
- 19:15: I chose to let the customer decide on NCB advisory claims (proceed or withdraw) over leaving them in limbo because the rules give the customer the choice but do not say what happens next.
- 19:15: I chose to cut Level 3 over a rushed agent because the brief says a polished Level 1 plus a correct Level 2 beats a rushed attempt at all three.
- 14 Dec 2026, 23:20: After the contest, I built both Level 3 agents on Gemini. I chose a plain `httpx` call to Gemini's OpenAI-compatible endpoint over an SDK, because it keeps the provider switchable and passes Gemini's thought signatures back untouched.
- 14 Dec 2026, 23:20: I chose to let the reviewer copilot only propose, through one `submit_recommendation` tool that a person applies, edits or dismisses, over letting it change a claim, because money and rejections stay with people.
- 14 Dec 2026, 23:20: I chose to make the filing assistant file through the same claim service as the form, and only with `customer_confirmed` set, over a separate agent write path, because the same validation and triage then apply to both.
- 15 Dec 2026: I moved the agents from Gemini to Groq (`openai/gpt-oss-120b`) because Gemini was overloaded, answering 503 or taking one to two minutes per call. The client is OpenAI-compatible, so only the endpoint, model and key changed.
- 15 Dec 2026: I chose a new `AWAITING_GARAGE_QUOTE` status over reusing `DOCS_PENDING` for cashless claims filed without an estimate, because the partner garage sends the quotation, so the customer must not be chased for it or have the claim auto-closed. Ops enters the quotation and triage re-runs.
- 15 Dec 2026: I chose to have the filing assistant ask all its questions in one reply and show them one at a time in the chat, over one model call per question, because it keeps the one-at-a-time feel at a fraction of the tokens.
- 15 Dec 2026: I chose to let ops escalate to SENIOR_REVIEW with a required tag over letting them approve small claims, because the user asked that only senior ops and admins decide money and rejections. A garage quotation stays in AWAITING_GARAGE_QUOTE for a senior to enter, rather than being escalated, because escalating would move it out of the only status where a quotation can be entered.
- 15 Dec 2026: I chose email-and-password customer accounts that each hold one or more policies over the earlier policy-number sign-in, because the user asked for real customer accounts an admin can manage. The policy number plus registration stays as the one-time proof that a policy is yours when you register or add it.
