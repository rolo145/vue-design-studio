# vue-design-studio

A local studio for designing UI in Vue with an AI agent. You say what you want, the agent builds real Vue screens, and the screens appear as live, clickable frames on a board. An approved screen is handed to the agent that works in the real app.

![The studio in use: three directions appear as frames, a comment, a frame marked Approved, the Copy link handoff, rounds and the design system](docs/demo.gif)

- **Real code, not pictures.** A screen is a Vue page built from Nuxt UI and your own components, so the design and the app share the same components and tokens.
- **A board for comparing.** Each feature is a canvas; each round of iteration is a row of frames. Mark frames chosen, approved or rejected, comment on them, and write notes beside them.
- **A design system the agent follows.** Theme, components, rules and a lint that checks the rules live in `system/` and are shown in the studio's Design system section.
- **Everything is a file.** Designs, comments, notes and board layout are files in the repository. No database, no account, no server besides the one on your machine.

![The board: a round of three screens as live frames, with the canvas's rounds listed on the left](docs/board.png)

This repository is the empty studio: no designs and no design system yet. It is a template you copy once for each app.

## Requirements

- Node.js 24.15 or 26 and newer
- [Claude Code](https://claude.com/claude-code), which runs the studio's skills in `.claude/skills/`. Another coding agent can read the same skills, but that is not tested.
- The default design system uses Nuxt UI and Tailwind. An app with its own components and styles replaces `system/` with them.

## Quick start

Clone the studio into a folder named after the app with `-design`, for example `shop-design`:

```bash
git clone https://github.com/rolo145/vue-design-studio.git shop-design
```

The copy is yours: point it at a repository of your own with `git remote set-url origin <your repository>`. Keep it next to the app's own repository:

```
shop/
  shop/          the app
  shop-design/   this studio
```

The studio is its own repository, so someone can design without access to the app.

```bash
npm install
```

```bash
npm run dev
```

The studio runs at `http://localhost:3000`. Then open the folder in Claude Code:

1. Say "set up the design system". The `start-design-system` skill asks about the app and builds its theme, rules and first components.
2. Say what you want to design, for example "design the orders list". The screen appears on the board as a frame.
3. Iterate: comment on a frame, ask for variants or a new round, mark the frame you choose.
4. Press **Copy link** on the approved frame and paste it to the agent in the real app. It names the screen's files, components and rules.

## Good to know

- **A personal tool, published as it is.** I build it for my own projects and change it as they need. There are no releases and no support; issues are welcome, but an answer may take a while.
- **Local only.** The studio is a development server for one person on one machine. Its API answers only under `localhost` and accepts changes only from its own pages. Do not put it on a network.
- **Desktop designs.** Frames have one screen size per canvas; there are no responsive breakpoints on the board.
- **Two hooks run on your machine.** `.claude/settings.json` has Claude Code run `.claude/hooks/lint-design.sh` after the agent edits a file (it lints a changed screen against the design system rules) and `.claude/hooks/check-logs.mjs` before the agent ends its turn (it checks that every round has its entry in the canvas's `log.md`). Both only read files in the studio's folder.
- **Updates are manual.** A copy does not follow this repository. To take a later change, apply its commit to your copy (`git show <commit> | git apply`). Studio changes live in `app/`, `server/`, `shared/` and `.claude/`; your `designs/` and `system/` stay yours.

## Finding a design

An area (`designs/<area>/`) is a screen of the product, and each feature designed for it is a canvas of its own. An open canvas shows only that feature.

| Action | Control |
|---|---|
| Go on where you left off | the studio opens on the canvas you had open last; **Home** in the rail shows Recent |
| Find a feature | **Designs** in the rail: a table of areas that unfold into their features |
| Another feature of the same area | the arrow beside the list's title, then the feature |
| The canvas's Markdown files (`log.md`, `notes.md`) | **Files** in the list on the left; it stays open until you collapse it |
| Jump to a round | **Designs** in the list on the left |
| Up one level, to the folder and on to all designs | the arrow beside the list's title; folders open inside the list |

## Board controls

| Action | Control |
|---|---|
| Pan | drag, or wheel / trackpad |
| Zoom | ⌘ or Ctrl with the wheel, pinch |
| Move a frame | drag its header |
| Use a frame | click inside it |
| Context menu | right-click a frame, a note or the empty board (Ctrl-click on a Mac): a frame's Open, Status and ⋯ actions, a note's Edit and Delete, or the board's toolbar |
| Back to the board | Esc, or click outside the frame |
| Screen size | click the size at the top right of the board (`1440 × 900`); it applies to every frame on the canvas |
| Hide rejected frames | **Rejected** at the top right of the board |
| Delete a screen | **Delete** in the frame's ⋯ menu; it goes with its notes and comments to the canvas's `.trash/`, and **Undo** in the notice brings it back |
| Write a note | **Add note** in the frame's ⋯ menu; the first line is its title. ⌘↵ saves, Esc cancels |
| Change a note | double-click its text |
| Move a note | drag its header; it snaps in line with frames and other cards. A note for a screen keeps a dashed line to its frame |
| Resize a note | drag its bottom right corner |
| Delete a note | **Delete** in the note's ⋯ menu; **Undo** in the notice brings it back |

## Structure

- `designs/<area>/<feature>/<round>/<screen>.vue`: one screen is one frame, a feature is one canvas, and each new round (`01`, `02-name`) is a new row.
- `designs/<area>/<feature>/<round>/round.json`: the round's title, description, sources and `status` (chosen, approved or rejected screens, set from the frame header).
- `designs/<area>/<feature>/board.json`: frame positions and `viewport`, the screen size of every frame on the canvas, and where each note's card stands.
- Notes are `.md` files, each a card on the board: `<round>/<screen>.md` for one screen (right of its frame, moving with it), and more as `<round>/<screen>.<name>.md` (under it, in one column), any other `.md` in a round folder or the canvas folder for the round or the whole canvas. `log.md` is not on the board: it is under **Files** in the list on the left. The agent writes a note when you ask for one; drag its header to move it.
- `designs/<area>/<feature>/comments.json`: comments on frames. Press **C** or click **Comment**, then click a frame. The agent reads open comments, resolves them and replies.
- `system/`: everything that decides how a design looks. Its one stylesheet `system/styles.css` (or `.scss`; Tailwind and Nuxt UI by default), optional startup code `system/setup.ts`, components, their documentation and the Components menu in `system/docs/` (`menu.json`), rules and other guides in `system/guides/` with the lint that checks them (`system/rules.lint.js`), the foundation pages (`system/foundations/`) and the theme (`system/theme/`: the design tokens, see below). Shown in the Design system section. Previews and exports load only this stylesheet, never the studio's own CSS.

The **Copy link** button on a frame copies a handoff you paste to the agent in the real app.

## Design tokens

The theme lives in `system/theme/tokens.json`, in the W3C Design Tokens format (DTCG 2025.10), the format that Figma, Tokens Studio and Penpot read. Importing it there is not tested.

- `base`: primitives (palette, scales). Only targets of aliases; never in CSS, never on screens.
- `ui`: semantic tokens as aliases (`ui.text.muted` → `{base.neutral.500}`), written out as Nuxt UI's `--ui-*` variables.
- Modes: `system/theme/tokens.<mode>.json` overrides semantic tokens; its CSS selector is in `tokens.json` under `$extensions["vue-design-studio"].modes`. A mode's block sets every token its file lists, so nested themes work. The base goes on `:root`, or on the selector in `$extensions["vue-design-studio"].selector`.
- `system/theme/tokens.css` is generated: the studio rewrites it on every save of a token file, `npm run tokens` does it by hand. Do not edit it. An invalid type, a missing alias or a cycle is reported with the token's path and the last good file stays.
- Tokens are optional: without `system/theme/tokens.json` the theme stays in the stylesheet.

## License

[MIT](LICENSE)
