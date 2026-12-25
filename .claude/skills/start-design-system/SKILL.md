---
name: start-design-system
description: Use when the designer starts designing a new app in a fresh copy of this studio, or asks to set up, restart or replace the look of the design system (theme, colors, typography, base components).
---

# Start a design system

## What a fresh studio has

A fresh copy of this studio is an empty studio, ready for designing one app:

- `designs/` is empty: no canvases yet.
- `system/components/` and `system/docs/` are empty: no components yet.
- `system/styles.css` is the one stylesheet of previews, component examples and exports: Tailwind, Nuxt UI and the theme from `system/theme/tokens.css`.
- `system/theme/tokens.json` holds the theme as design tokens (DTCG 2025.10): neutral black-and-white values, only so previews render. `system/theme/tokens.css` is generated from it; never edit it.
- `system/foundations/` has Colors, Typography and Radius pages drawn from those tokens.
- `system/guides/RULES.md` has no rules for the look yet, only the general ones and the "Checked automatically" section.
- `system/rules.lint.js` already enforces "Checked automatically" on every screen: the default rules for an app built on Nuxt UI and Tailwind. They keep a design rebuildable 1:1 in the real app.

Everything that decides how a design looks is in `system/`. The studio only loads `system/styles.css` (or `system/styles.scss`), runs `system/setup.ts` when it exists, lints with `system/rules.lint.js` and shows `system/foundations/`.

The studio itself (`app/`, `server/`, `shared/`) is not part of the design system. Do not change it here.

Starting a new app means building this app's own system in that place. When a system already exists and the designer wants a new look, replace it in place; never build a second system next to it.

## 1. Ask first

Before touching any file, ask the designer in one message:

- What the app is and who uses it.
- How it should feel, in a few words (calm, dense, playful, …).
- Brand colors, or none.
- Apps or screens they like as a reference.
- Which screens they want to design first.
- What the real app is built with: Nuxt UI and Tailwind, or something else (its own components and SCSS, another library). When the app exists, read its code to confirm.

Wait for their answers.

## 1b. Fit the system to the app's stack

For an app on Nuxt UI and Tailwind, keep the default `system/` and go on with the theme.

For any other stack the design must be built the way the real app builds its screens, so replace the defaults in `system/`:

- `system/styles.css` or `system/styles.scss` (exactly one): what the app loads globally (its reset, fonts, variables, global classes). Add the dependencies the stack needs (for example `sass`) with exact versions.
- `system/setup.ts` when the app's components need something at startup (i18n, a store, directives). It is a Nuxt plugin; it must never import styles, because it also runs in the studio.
- `system/rules.lint.js` with the same intent for this stack (its own rules in ESLint's flat config form instead of `designRules()`): a screen uses only system components and the app's own classes and tokens, no raw colors, nothing the real app could not rebuild. Cover each rule with a case in `tests/designRules.test.ts`.
- `system/guides/RULES.md`: the general rules and "Checked automatically" rewritten for this stack.
- `system/foundations/`: Colors, Typography and other pages drawn from the app's own variables; remove pages that do not apply. `system/foundations/menu.json` (a list of slugs) sets their order.
- Tokens are optional on another stack. Either keep the theme in the stylesheet and delete `system/theme/tokens.json` and `system/theme/tokens.css`, or write `system/theme/tokens.json` with top-level groups named after the app's own variables (`color.brand` becomes `--color-brand`) and `@import "./tokens.css"` from the stylesheet (SCSS imports CSS too).

The rest of this skill assumes Nuxt UI; for another stack, apply each step to the app's own variables and components.

## 2. Theme

Write the theme into `system/theme/tokens.json` (DTCG 2025.10), replacing the neutral values:

- `base`: the primitives, the app's palette and scales (`base.blue.600`). They are only targets of aliases: they are not written to CSS and screens never use them.
- `ui`: the semantic tokens, one for every Nuxt UI variable, as an alias to a primitive (`"$value": "{base.blue.600}"`): `ui.primary` … `ui.error`, the text, background and border levels (`ui.text.$root` is `--ui-text`, `ui.text.muted` is `--ui-text-muted`) and `ui.radius`. Give each token whose meaning is not obvious a `$description`.
- Values follow DTCG 2025.10: a color is `{ "colorSpace": "srgb", "components": [r, g, b], "hex": "#…" }` with components from 0 to 1, a dimension is `{ "value": 0.5, "unit": "rem" }`.
- Dark mode or other themes: put the selector in `tokens.json` under `"$extensions": { "vue-design-studio": { "modes": { "dark": ".dark" } } }` and write `system/theme/tokens.dark.json` with only the semantic tokens that differ. A mode never changes `base`. Its CSS block sets every token its file lists, so a theme nested in another (a team inside a team, `.dark` inside `.light`) takes nothing from the outer one. When the base must also apply under a class (dark by default, `.dark` inside a `.light` box), name its selector: `"$extensions": { "vue-design-studio": { "selector": ":root, .dark" } }`.

Every color has a meaning; red is for errors unless the designer says otherwise. Replace the root `$description` with one about this app. The studio regenerates `system/theme/tokens.css` on every save; without it running, run `npm run tokens`. An error names the token and keeps the last good `tokens.css`. Never edit `tokens.css`, and do not write theme values into `system/styles.css`.

## 3. Rules

Write the top part of `system/guides/RULES.md` for this app, replacing the "no design system yet" sentence: what the look is, what each color means, how many primary actions a screen has, what is not used. Keep the general rules and the "Checked automatically" section. When a rule changes what lint enforces (for example shadows are allowed), change `system/rules.lint.js`, `tests/designRules.test.ts` and the "Checked automatically" list together.

## 4. Base components

Build the components the first screens need, one at a time, each through the `design-system-component` skill so it has its doc and examples with all its states. Each is a thin wrapper over a Nuxt UI component, styled through the `ui` prop it passes, with the props screens need and nothing more.

Always start with these, because lint blocks the plain HTML on screens:

- `Glyph`: icons, wrapping `UIcon` with Lucide icons (`@iconify-json/lucide`).
- `Anchor`: links, instead of `a` and `NuxtLink`.
- `Button`: instead of `button`.

Then add what the first screens use. A typical base set: `Input`, `FormField`, `Switch`, `Card`, `Badge`, `Modal`, `Table`, `Tooltip`, `Skeleton`. Do not build a component no screen needs yet; add it when a screen does.

## 5. Show it

Build a specimen canvas `designs/design-system/<round>/` with one screen that shows the colors, type and every component in use, using the `design-screen` skill. The designer reacts to it; iterate there with the `design-iteration` skill until they say the system fits. Record the rounds in that canvas's `log.md`.

## Done when

- `npm run lint` and `npm test` pass.
- The Design system section at `http://localhost:3000/system` shows the new rules under Rules, the theme on the Colors and Typography pages, and every component with its states.
- The designer has approved the specimen.
