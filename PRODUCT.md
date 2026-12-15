# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + TypeScript + Vite for two separate frontends (customer on port 3000, ops on port 3001), shadcn/ui on Tailwind, GSAP for motion. Python FastAPI + SQLite backend on port 8000. Chosen by the user.

## Users

- **Policyholder (customer app).** An Indian private-car owner with a SureDrive own-damage policy, usually on a phone, often at the roadside or the same evening, on the worst day of their month. Job: file a damage, theft, flood or glass claim, add photos, understand what they will get, and know what happens next without phoning anyone.
- **Claims ops (ops app).** A claims handler working a queue of hundreds of mostly simple claims a day on a desktop. Job: find the claims that need a human, see what the rules engine decided and why, act (approve, request documents, reject with a reason), and keep SLAs. An ops lead also watches load, automation and SLA health.

## Product Purpose

ClaimDesk is a motor claims product that serves both sides of one claim. Customers file in short steps and track a clear timeline; ops sees an automatically triaged queue with the reason for every decision. Success: a simple claim is filed in minutes and fast-tracked without a human; a customer never learns late that the payout is smaller than expected; an ops person can explain any decision in one glance.

## Positioning

ClaimDesk shows the money before the customer commits: a live, line-by-line payout estimate (depreciation, ₹1,000 deductible, IDV cap) and a no-claim-bonus advisor that tells the customer when claiming would cost more than it pays. The same rule trace the customer's number comes from is what ops sees.

## Operating Context

- Customer: mobile web first; customers sign in with email and password, and prove a policy is theirs once with its policy number plus vehicle registration. Damage photos are required; other documents (RC, driving licence, repair estimate, FIR, both keys) are declared.
- Ops: desktop, long sessions, keyboard use, two-window demo alongside the customer app.
- Rules come from the synthetic SureDrive policy and ops playbook (`docs/RULES.md`) and its clarifications (`handbook/rules-clarifications.md`). Today is treated as 12 Dec 2026 in the kit data.

## Capabilities and Constraints

- Statuses, flags, rule names (R1–R8) and API field names follow the rules document exactly.
- Recommended rejections are never shown to the customer as rejections; a human confirms first.
- All data is synthetic. Level 3 agents (ops reviewer copilot, customer filing assistant) run on Groq when a key is set; they propose or file only through their tools, and people decide money and rejections.
- Amounts are whole Indian rupees with Indian digit grouping (₹1,25,000).

## Brand Commitments

- Name: **ClaimDesk**. No existing logo; a typographic wordmark is to be designed.
- Voice (confirmed): calm, plain English, short sentences for someone having a bad day. Insurance terms (IDV, NCB, deductible, depreciation) explained where they appear.
- Visual reference chosen by the user: fineacts.co, adapted to stay trustworthy for an insurance claim.

## Evidence on Hand

- Synthetic kit data: `backend/data/policies.json`, `garages.json`, `seed_claims.json`.
- No real customers, testimonials, ratings, partner logos or statistics exist. Do not fabricate any.

## Product Principles

1. Answer three questions on every customer screen: what is happening, what do you need from me, what happens next.
2. Show the money early and explain it.
3. Every automated decision carries its reason; humans own money and rejections.
4. The ops queue opens on the work that needs a human, not on everything.
5. Never lose what a customer typed or uploaded.

## Accessibility & Inclusion

WCAG AA contrast, full keyboard use, visible focus, labels on every input, reduced-motion respected. Mobile widths from 360px.
