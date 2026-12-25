# vue-design-studio

A studio for designing the UI of one app. The designer says what they want, the agent builds real Vue screens, and the screens appear as live frames on a board. A finished design is the basis for the real app.

Skills for this work:

- `design-screen`: building or changing a screen.
- `design-review`: checking a screen or round against the design system; reports first, fixes only what the designer picks.
- `start-design-system`: making the system this app's own at the start of a new app.
- `design-iteration`: iterating, variants, rounds and notes.
- `design-system-component`: components, theme and design system rules.

## Where things belong

- `designs/` and `system/`: the content of this app, where most of the work happens. Designs follow `designs/<area>/<feature>/<round>/<screen>.vue`. Rounds are named `01`, `02-name`. Iterate on existing screens in place; add a screen or round only when the designer asks.
- `app/`, `server/`, `shared/`: the studio itself (board, menu, preview). Change these only when explicitly asked.
- Everything that decides how a design looks is in `system/`: its one stylesheet `system/styles.css` (or `.scss`), the optional startup code `system/setup.ts`, the theme as design tokens in `system/theme/tokens.json` (generates `system/theme/tokens.css`), the lint rules `system/rules.lint.js` with `system/guides/RULES.md`, and the foundation pages in `system/foundations/`. Previews, component examples and exports load only that stylesheet, never the studio's own CSS, and it must not affect the studio interface.

## Boundaries

A local tool for one user. No database, login or app backend. Designs are desktop only.

## Commands

- `npm run dev`: studio at `http://localhost:3000`
- `npm test`, `npm run lint`, `npm run typecheck`

Dependencies use exact versions. Change them only when asked.
