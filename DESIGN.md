# DESIGN.md

Frontend and UI rules for AI coding agents. Read this for any UI work (components, pages, styling, layout, animation). Everything in `AGENTS.md` still applies.

## Always
- **Invoke the `impeccable` skill every time you do UI work**, before you start building, and follow its guidance so the result looks polished. Check the finished UI against it again before opening the PR.

## React
- Function components + hooks only. One component per file; file name = component name (`LoginForm.tsx`).
- Keep components small and presentational; move logic into hooks (`use-*.ts`) or services.
- Typed `Props`; avoid prop drilling deeper than ~2 levels (use context or a store).
- Stable `key`s (not array index for lists that change).
- Feature UI lives in `src/features/<feature>/components/`; shared UI in `src/shared/ui/`.

## Components: shadcn/ui
- All React projects build UI from shadcn/ui components. Add them with the CLI (`npx shadcn@latest add <component>`, via the repo's package manager).
- Never hand-roll a component shadcn already provides. Build custom components by composing shadcn ones.
- Generated components live where `components.json` points (e.g. `@/shared/ui`). Restyle via theme tokens and variants, not one-off overrides.
- **@shadcn/lint:** if not already set up, read https://github.com/shadcn-ui/lint/blob/main/SETUP.md and follow it to set up `@shadcn/lint`, on its own `chore/` branch and PR. Once set up, it must pass like any other check.

## Styling
- Use one styling approach per project (Tailwind preferred with shadcn); don't mix approaches.
- Use design tokens/CSS variables for colour, spacing, radius, typography. No hard-coded one-off values.
- Mobile-first and responsive; check small, medium and large widths.
- Support light/dark themes through tokens if the project has them.

## Animation: GSAP
- Use GSAP (`gsap` + `@gsap/react`) for anything beyond simple hover/focus transitions, which can stay in CSS/Tailwind.
- In React use the `useGSAP` hook scoped to a ref (auto cleanup), never raw `useEffect`.
- Register plugins once (`gsap.registerPlugin(...)`) in a single setup file.
- Animate `transform`/`opacity`, not layout properties. Keep motion purposeful and short.
- Respect `prefers-reduced-motion` via `gsap.matchMedia()`.
- Keep timelines in the feature that owns them.

## Accessibility
- Semantic HTML (`button`, `nav`, `main`, headings in order). Labels on every input, `alt` on images.
- Fully keyboard navigable with visible focus states.
- WCAG AA colour contrast.

## Performance
- Lazy-load heavy routes/components; optimise and size images.
- Avoid needless re-renders (memoise only when measured to help).

## UI testing
- Test components with Testing Library, querying by role/label as a user would, not by class or test ID where avoidable.
- Keep Playwright tests to a minimum: only the few most critical user flows. Prefer component tests; don't add Playwright tests for every UI change.
- Include screenshots or a short recording of UI changes in the PR.

## ClaimDesk visual system

The customer and reviewer handle the same claim ticket. Both apps use the colours, type and paper treatments in [the shared theme](shared/src/theme.css). The policyholder’s and reviewer’s tasks are described in [PRODUCT.md](PRODUCT.md), with the illustrated journey in [the line-art brief](docs/ClaimDesk_Line_Art_UI_Brief.md).

- **Garage entry.** Place the policy form beside the graphite service bay on wide screens. On phones, keep the illustration shallow so the fields stay within reach. Draw the car and two-wheeler in side elevation under a garage light. Use warm-white contours, lighter construction lines and enough open space to read the wheels and silhouette at phone size. Reuse the [original drawings](shared/src/art/) and outlined registration plate. For an unknown policy model, show the plate alone.
- **Paper and type.** Inside the apps, use warm paper, near-black ink and square corners. Use a strong ink rule around a ticket, a fine rule between figures and a dashed line at a tear. Keep reading surfaces plain. Figtree Variable supplies closely set bold headings and regular body text. Keep plates, references and amounts selectable. Align rupees with tabular figures and Indian digit grouping.
- **Claim ticket.** Reuse the [ticket stub](shared/src/desk/TicketStub.tsx) for the claim reference and incident date. A tinted paper stub and punched perforation distinguish it from the body, where the reader finds the status, owner and next action. Customers see plain-language labels. Reviewers see the exact rule status and its reason.
- **Colour and ownership.** Marker yellow signals that a person needs to act. Sky blue marks team ownership or the selected row. Mint with dark green ink marks receipt, approval or settlement. Alarm red marks errors, rejections and SLA breaches. Pair each status colour with a readable label. In charts, label values directly and reserve red for SLA risk.
- **Payout receipt.** Show the garage estimate and estimated payout before the customer expands anything. Print the payout in paper-coloured type on an ink band. At the perforation, the keyboard-operable **Why ₹…?** disclosure opens the server’s item amounts, depreciation, deductible and any applicable add-on or cap. During filing, selecting an item identifies its matching quote row even when two names repeat. For theft, start with insured value and explain the deductible. Print a confirmed approved amount on its own mint line.
- **Motion and focus.** Reveal the selected vehicle profile briefly. When a fresh payout arrives, animate the total and highlight changed figures. Announce the final amount once. With reduced motion, show the drawing and final values immediately and keep tickets still on focus. Keep the form, receipt disclosure and navigation usable throughout.
