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
