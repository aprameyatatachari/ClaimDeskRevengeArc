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

Recorded from the built customer and ops apps. Tokens live in `shared/src/theme.css`; both apps import it, so change a value there and nowhere else.

- **World:** a printed campaign sheet after fineacts.co, made calm enough for insurance. White paper, ink-black type, 2px ink rules, square corners (`--radius: 0`). Light only: the apps are used in daylight on phones and in bright offices.
- **Type:** Figtree Variable for everything. Headlines at weight 900 with tight tracking (`text-display` 3.5rem, `text-headline` 2.25rem); body at 16px on phones; `tabular` for every amount.
- **Colour carries meaning, never decoration:**
  - `marker` yellow: someone must act now. For customers it is "your turn"; for ops it is a status that needs a person.
  - `sky` blue: we are on it, waiting on someone else, or the selected row.
  - `mint` with `mint-ink`: settled or received.
  - `alarm` red: SLA breaches, rejections and errors only.
- **Components:** shadcn/ui (Lyra style) restyled to the tokens. Panels are 2px ink boxes with a `paper-2` title bar in ops. The payout is shown as a receipt: lines, deductions and one inverted ink total.
- **Status names:** ops shows the exact rules status names (`MANUAL_REVIEW`). Customers see plain labels from the API and never see internal review states.
- **Motion:** one authored moment: the payout total counts up when it changes, through GSAP `matchMedia` so reduced-motion users see the final value at once. Ops has no decorative motion; transitions are 150ms colour changes.
- **Charts:** one series per chart, in ink, with values written beside bars. Red appears only on SLA-risk buckets.
