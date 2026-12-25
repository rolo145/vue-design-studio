---
name: design-review
description: Use when the designer asks to check, review or audit a screen, a round or a canvas against the design system, or asks whether a design is 1:1 with how it will be in the app.
---

# Design review

A review reports; it does not fix. The designer decides which findings get fixed. Change no file until they answer, even when a fix looks invisible or obvious: those are exactly the ones they want to see.

## What to check

For every screen in scope, read the screen, its `_components/`, `system/guides/RULES.md` and the docs of each component it uses. Then check:

1. `npx vue-lint <files>` passes. Lint already catches raw values: palette colors, arbitrary values (hex, odd px) and every inline style; do not look for them by eye.
2. Every rule in `system/guides/RULES.md`, including the ones lint cannot see (one primary action, red only for errors).
3. Each component is used as its `system/docs/<Name>.md` says ("When to use", "When not to use").
4. Each component gets only props and slots its docs and examples show. An undocumented prop that works only because it falls through to Nuxt UI is a gap in the system, not in the screen.
5. No local restyling of a system component with classes, and no look made outside tokens (for example `opacity-*` on text instead of `text-dimmed`).
6. Open comments in the canvas's `comments.json` on these screens, and the states of one screen are in its state switch (`defineOptions({ states })`), not in frames of their own, as the `design-screen` skill says.
7. The preview `http://localhost:3000/preview/<path>` renders without console errors. Check it in the background, without opening a browser beside the chat: the designer already sees the screen on the board. Show the preview only when the designer asks for it.

## The report

Reply with exactly this shape, in the designer's language:

```markdown
**<screen or canvas>**: <one sentence verdict>. Lint: passes / N errors. Preview: OK / problem.

1. **<short title>** · Screen
   <what is wrong, `file:line`> · Rule: <RULES.md line or the component doc>
   Fix: <the change you propose>
2. **<short title>** · System
   ...
3. **<short title>** · Decision
   ...

Write the numbers I should fix.
```

Each finding has one type:

- **Screen**: the screen breaks the system; the fix is in the screen.
- **System**: the system is missing something (a prop, a variant, a component, a token, a rule); the fix goes through the `design-system-component` skill.
- **Decision**: the rules do not say; the designer chooses. Give the options.

Number findings across the whole report, most important first. A clean review says so in the verdict line and lists nothing.

## After the designer answers

Fix only the numbers they name, in the files they point to. Then run lint again and reply with the numbers you fixed. Findings they reject stay as they are; do not change the rules to record them unless they ask.
