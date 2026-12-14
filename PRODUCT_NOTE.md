# Product note: ClaimDesk (one page)

**Name:** Aprameya

## 1. Who I'm building for

**Neha, policy MP-1006.** She has just reversed her Baleno into a pole in an office car park. The bumper is cracked, she is late, and she has her phone and nothing else. She wants to know three things: is this covered, how much will I get, and what do I do next. She will not read a policy PDF.

**Ravi, claims ops.** It is 4 pm and he is on claim number 200 of the day. Most claims are simple. He needs the queue to show him the few that need a human, and for each one he needs to see what the engine decided and why, in one glance, so he can agree or overrule it.

## 2. My bet

**ClaimDesk shows the money before the customer commits.** A typical claim form asks for everything, then goes quiet for a week, then pays less than expected. ClaimDesk computes the payout while Neha types the estimate, line by line (depreciation, ₹1,000 deductible, IDV cap), and tells her when claiming would cost more in lost no-claim bonus than it pays. She decides with the numbers in front of her.

You see it in the customer app on the estimate step (live breakdown) and on the tracker (the NCB choice). Ops sees the same numbers, plus the rule that fired, on the claim page.

## 3. My two screens

```text
CUSTOMER: claim tracker                     OPS: queue + claim
+---------------------------------+         +----------------------------------------------+
| CL-0117  Rear bumper            |         | Needs action (4) | SLA risk (1) | All (14)  |
| [ Fast-tracked  ₹6,750 ]        |         | CL-0115  MANUAL_REVIEW  57h  ! SLA breach    |
| What's happening: approved      |         | CL-0116  SENIOR_REVIEW  30h  Theft ₹3.79L    |
| What we need: nothing           |         +----------------------------------------------+
| What's next: repair at          |         | Engine: R7 payout ₹6,750 <= ₹25,000 and     |
|   Silk Board Motors (cashless)  |         |   network garage -> fast track              |
| o Filed  o Checked  * Approved  |         | Payout lines | Docs | Photos | History      |
+---------------------------------+         | [Approve] [Request docs] [Reject...]        |
                                            +----------------------------------------------+
```

The most important thing on the customer screen is the **next step**. On the ops screen it is the **engine's reason**.

## 4. My assumptions

The full list is in [handbook/rules-clarifications.md](handbook/rules-clarifications.md). The three that matter most:

1. **Total-loss candidates are not paid as total loss automatically.** Part A pays `IDV − ₹1,000` for theft or total loss, but the flag is only a *candidate*. The estimate stays line-based and a senior reviewer decides.
2. **Flags are computed before triage, rule flags after.** `HIGH_VALUE` uses the payout under the policy terms, even when R1 or R2 then sets the payable amount to 0.
3. **A ₹0 payout is never fast-tracked.** R7 needs a payout above zero; otherwise R8 sends it to manual review.

## 5. Plan and cuts

1. Rules engine and contract API, tested against the 7 practice claims and the edge cases in Part D.
2. Customer app: sign in, file in steps, upload photos, track.
3. Ops app: queue, claim detail with the decision trace, actions and audit, analytics.
4. **Cut:** Level 3 agent (needs the PO go-ahead), real SMS or WhatsApp, cloud storage.
