# Design system rules

This app has no design system yet. Start one with the `start-design-system` skill: it writes the rules for this app's look here, above "Checked automatically".

- Screens are built only from components in `system/components/`. Nuxt UI `U*` components are allowed only inside them.
- Components have plain names: `Button`, `Input`, `Modal`.
- Colors and tokens come only from the theme: `system/theme/tokens.json`, generated into `system/theme/tokens.css` and loaded by `system/styles.css`.
- When a component is missing, first add it to `system/components/`, document it in `system/docs/` with all its states, and only then use it.

## Checked automatically

A design must be rebuilt 1:1 in the real app from the same components and theme, so `npm run lint` enforces these rules in `designs/` and `system/`. They are defined in `system/rules.lint.js`. These are the default rules for an app built on Nuxt UI and Tailwind; for an app built otherwise, the `start-design-system` skill replaces them with rules for its stack.

- A screen uses only system components, its own `_components/`, and layout HTML (`div`, `section`, `p`, `h1`, `ul`, …). No `button`, `input`, `a`, `table`, `dialog`, `img`, no `U*`, no `NuxtLink`.
- Colors only as theme classes: `text-highlighted`, `text-muted`, `bg-elevated`, `border-default`, `bg-inverted`, … No palette colors (`text-gray-500`, `bg-white`) and no hex.
- Spacing, type and radius from the Tailwind scale. Arbitrary values (`[...]`) only for sizes and grid tracks: `w-[20rem]`, `grid-cols-[1fr_20rem]`.
- No shadows, no inline `style` or `:style`, no `<style>` block.
- Icons through `Glyph`. Custom artwork (a logo) as SVG only in `_components/`, colored with `currentColor` or `var(--ui-*)`.
- Imports only from `_components/` and `_data/`, never from `@nuxt/ui` or the studio.
- `eslint-disable` comments do not work in designs. A rule that blocks a design means a component or token is missing: add it to the system first.
