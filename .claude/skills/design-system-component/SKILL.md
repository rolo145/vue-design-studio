---
name: design-system-component
description: Use when adding, changing, replacing or documenting a component in system/components/, or changing the design system's theme, rules, guides or foundation pages.
---

# Design system component

Before you start, read `system/guides/RULES.md`.

## Components

- Components live in `system/components/` and have plain names (`Button`, `Input`, `Modal`), not names specific to the app.
- Nuxt UI `U*` components are allowed only inside system components.
- Do not name a component `Icon` or `Link`, or after another Nuxt built-in such as `Title`, `Meta`, `Head` or `Body`: Nuxt registers those itself. Use `Glyph` and `Anchor`.
- Replacing a component means changing its file while keeping how screens use it.
- Colors and tokens come only from the design system's theme, as `system/guides/RULES.md` says.

## Theme

- When `system/theme/tokens.json` exists, the theme is there: a color, radius or font changes in the tokens, never in `system/styles.css` or the generated `system/theme/tokens.css`. A new color is a primitive in `base` plus a semantic alias in `ui` (or the app's own group); a mode (`system/theme/tokens.<mode>.json`) changes only semantic tokens. The studio regenerates `tokens.css` on save, `npm run tokens` does it by hand.
- Without `system/theme/tokens.json`, the theme is in the stylesheet, `system/styles.css` (or `.scss`).

## Documentation

A component appears in the Design system section. For a component `Name`, create:

- `system/docs/Name.md`: frontmatter with `title` and `description`, then a `## When to use` section and optionally `## When not to use`.
- `system/docs/Name.examples.vue`: every meaningful state in `<ExampleState label="...">`, for example default, loading, empty, error, disabled.

### The menu

- A component directly in `system/components/` is listed on its own. A component in a subfolder (`system/components/forms/Input.vue`) is listed in a group named after its first folder (`forms`). Group components into folders once the system has more than a handful.
- A component that is never placed on a screen by itself, only as part of another one (a table row, a menu item), gets `internal: true` in its doc's frontmatter. It is then listed in "Internal parts" at the end of the menu, whatever its folder:

  ```md
  ---
  title: Table row
  description: One row of Table.
  internal: true
  ---
  ```

- Once folders no longer say what a component is for, `system/docs/menu.json` groups the menu by purpose instead. The menu follows its groups and items in order; a component it does not list goes to "Other", and an internal part it lists sits in its group. `tags` adds labels to a component in the menu and on its page:

  ```json
  {
    "groups": [{ "label": "Forms", "items": ["Input", "Select"] }, { "label": "Data", "items": ["Table", "TableRow"] }],
    "tags": { "Select": ["Beta"] }
  }
  ```

- The component's page shows its props, events and slots read from its file, with the comment above each prop as its description, so write that comment where a prop's name does not explain it.

## Guides

Every Markdown file in `system/guides/` is a guide: its own page under Rules, titled by its first heading. `RULES.md` is one; add others (writing style, accessibility) as `system/NAME.md` when the designer asks for guidance that is not a rule for one component.

- `RULES.md` comes first, then the guides `system/guides/menu.json` lists (`["WRITING", "ACCESSIBILITY"]`) in its order, then the rest by title.
- A subpage is `system/NAME.sub.md` next to its page: `WRITING.errors.md` is listed under `WRITING.md`.

## Foundation pages

Foundation pages are files of the design system in `system/foundations/`; the studio draws none of its own. The template starts with Colors, Typography and Radius.

- `system/foundations/<slug>.vue` appears at `/system/foundations/<slug>`. The menu label comes from the file name: `text-styles.vue` is "Text styles".
- A subpage is `<slug>.<sub>.vue` next to its page: `colors.status.vue` is listed under Colors as "Status" and titled "Colors / Status".
- `system/foundations/menu.json`, a list of slugs (`["colors", "typography", "radius"]`), sets the order; pages it does not list follow alphabetically. To remove a page, delete its file.
- `system/foundations/<slug>.md` holds the rules for that foundation; the studio shows it above the page, and the agent reads it before designing.
- Examples: `palette.vue` for the app's own palette, `text-styles.vue` for its named text styles, `icons.vue` for the icons it uses.
- The page renders in its own frame with only the design system's stylesheet, under the page's title. It follows the same rules as the rest of `system/`, except that it may use `:style` to draw the theme's tokens as swatches. `<TokenList prefix="ui.text" :types="['color']" />` lists the tokens of `system/theme/tokens.json` under a path (name, CSS variable, alias, value, description, one column per mode).

## Rules

`system/rules.lint.js` enforces the rules in `system/guides/RULES.md`. Change it only when the designer changes a rule, and keep `RULES.md`, the "Checked automatically" list and `tests/designRules.test.ts` in step. A new system component is allowed on screens automatically.

## Verification

Run `npx vue-lint system designs` and fix every error.

Open `http://localhost:3000/system/Name` and check every state.
