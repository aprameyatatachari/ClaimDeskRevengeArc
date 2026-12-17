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

### World
Light passing through a headlamp. One authored image, the headlamp lens, carries the material detail; every working screen is ivory paper with fine midnight rules, aligned rupee columns and space around the decision that matters. Tokens live in `shared/src/theme.css`; hex values are mirrored in `shared/src/palette.ts`, where contrast is tested.

| Role | Token | Value |
| --- | --- | --- |
| Ink, dark surfaces | `--midnight` (`--ink`) | `#102331` |
| Paper | `--ivory` (`--paper`) | `#F7F4EC` |
| Rules, quiet text on dark | `--aluminium` | `#C1C9CB` |
| Signal (primary action, the deciding rule, the lens glint) | `--amber` | `#F2AD43`, always with midnight text |
| Input and panel fill | `--field` | `#FFFDF8` |

Amber is scarce: one primary action per view, the current step, the deciding rule. Never amber text on ivory.

### Type
- Display: Bricolage Grotesque (`font-display`), for page titles, the hero and the payout total only.
- UI: Inter for everything else.
- Rupee figures use `tabular-nums` and Indian digit grouping (`formatRupees`). Columns of money align right.

### Status
Every status maps to one of four tones in `shared/src/status-tone.ts` and renders through `StatusMarker`, which always shows an icon and words, never colour alone:
- attention (amber): someone must act now.
- neutral (aluminium): waiting, in progress, closed.
- approval (green): approved or paid.
- error (red): refused or failed.

An amount that is not known yet is written in words ("Awaiting quote", "To be confirmed"), never as ₹0.

### Customer app
- Landing: the headline and actions on midnight, the headlamp filling the right half on desktop and a shallow lens crop under the actions on phone. Then the estimate receipt, the handover slip and first steps.
- Working pages (`desk-page`): one column on phone; on desktop the main task sits beside a receipt or aside. Claim detail leads with status, then who acts next and what to do, then the receipt, documents, photos, messages and timeline.
- Filing: the step sits beside the live receipt, with sticky Back and Continue. Paper documents marked as sent stay separate from photos actually uploaded.

### Staff app
- A fixed midnight rail from 1100px (brand, nav, the signed-in person and their role), a top bar below that.
- Queue: a `role="table"` of aligned columns, keyboard `j`/`k`/`Enter`, the selected row in the address bar, and a side preview from 1536px.
- Review detail groups recommendation and reason, money and evidence, history, and an Action aside. Words that reach the customer sit inside a blue rule; desk-only notes sit on dashed, striped grey.
- Analytics opens with "Where is work waiting?". The copilot is optional and kept apart from the decision.

### Avoid
Side-stripe accent borders, gradient text, glass panels, decorative motion on working screens, and colour as the only signal.

### Motion
Motion explains a change; it never decorates. All of it goes through `shared/src/motion.ts` (`MOTION_OK`, `MOTION_REDUCED`, `useArrival`, `useStatusFlash`) and is skipped under reduced motion.

| Moment | Motion |
| --- | --- |
| Lens handoff (landing, desktop with a mouse, motion allowed) | An amber reflection scrubs along the lens ridge and lands on the receipt's total rule (GSAP ScrollTrigger, loaded only by the landing page). Phone and reduced motion get the still image. |
| Lens ignition | 720ms on first load, skipped when the scroll position is restored. |
| Live headlamp (landing, same desktop conditions as the handoff) | A WebGL light relights the drawing: it follows the pointer across the hero and drifts slowly when idle. Reflector facets flash at their own angles, the lens flutes bend and streak, the amber marker warms, and the lamp falls into shadow away from the light. It warms up over 720ms, is loaded only by the landing scene, draws only while on screen, and leaves the still drawing in place if WebGL is missing or lost. |
| Payout change | Changed line washes amber 0.22 to 0 over 320ms; the total underline draws in 180ms and fades over 140ms. The latest reply wins. |
| Handover | 160ms. |
| Filing steps | x ±10px and opacity 0.85 to 1 over 180ms; opacity only on phone. |
| Upload confirmed | Check scales 0.9 to 1 over 160ms, after the server confirms. |
| Submission stamp | The reference and "Go to my claim now" show at once; the stamp drops 8px and scales 1.08 to 1 (0 to 160ms), ink fades in (160 to 300ms), settles by 450ms. Skipping and finishing share one guarded handler; reduced motion navigates at once. |
| Queue preview | Opacity 0.8 to 1 over 120ms. |
| Disclosure chevron | Rotates 0 to 90 degrees over 140ms. |
| Status flash | 0.2 to 0 over 240ms. |
| Dialogs | Opacity 0.85 to 1, y 4px to 0, 140ms. |
