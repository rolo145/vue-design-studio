---
name: design-screen
description: Use when building or changing the content of a design screen in designs/.
---

# Design screen

Before you start, read `system/guides/RULES.md` and look through `system/components/`. If the canvas has a `comments.json`, read the open comments on the screen you are changing; the `design-iteration` skill says how to resolve them. For each component you use, read `system/docs/<Component>.md` and follow its rules on when to use it.

## One request, one frame

The board should stay easy to read, so a request makes one frame in one round, unless the designer asks for more.

- Build what the designer asked for as one screen. Its dialogs, steps, progress, validation errors, unsaved changes and other states live in that same screen, never in frames of their own (`-loading`, `-error`, `-empty`, `-dialog`, `-no-permission`).
- Every state the designer should see gets its own entry in the screen's state switch, so they never have to look for it, also when the screen reaches it by use (a click opens the dialog). List the states in the order the designer will go through them, the normal state first, named in a few plain English words:

  ```vue
  <script setup lang="ts">
  defineOptions({ states: ["Default", "Uploading", "Upload failed", "No permission"] });
  defineProps<{ state: string }>();
  </script>
  ```

  The studio shows them as a switch above the frame (on the board and in the full view) and passes the chosen one as `state`. The screen draws itself from it: data from `_data/` for that state, the dialog open, the error shown. Clicking in the screen still works as in the app. A screen with one state leaves `states` out. Comments are left in the state the designer sees, and an exported HTML file has the same switch at the top.
- A new screen goes into the canvas's latest round; a new canvas starts with round `01`. Start a new round only when the designer asks for one (the `design-iteration` skill).
- More frames only when the designer asks for more designs: "make two variants", "try it another way". Then add exactly as many as they say. A new state is a new entry in the switch, not a frame.

## Files

- One screen is one file: `designs/<area>/<feature>/<round>/<screen>.vue`. The file name is the frame name the designer uses to refer to it.
- Name a screen by a letter and what it is or how it differs: `a-list`, `b-delete`, `c-remove-write`. No round number (`2-detail`) and no repeat of the round's name (`09-prototype/9-prototype`): the folder and the round's title above the frames already say them.
- Do not start names with `.` or `_`; such files do not appear as frames.
- Helper files belong in `_components/` and `_data/` in the design folder.
- Create the file and the frame appears on the board within 2 seconds. Do not touch `board.json` for a new frame.

## Components and styles

- Screens use only components from `system/components/`. Do not use Nuxt UI `U*` components directly on screens.
- Colors, tokens, classes and layout follow `system/guides/RULES.md`: only what the design system's stylesheet (`system/styles.*`) defines. No hard-coded colors.
- When a component is missing, use the `design-system-component` skill first.

## Screen size

A screen is designed for the size of its canvas, shown at the top right of the board (1440 × 900 unless the canvas's `board.json` sets `viewport`). Check the preview at that width, and make the layout hold at the other desktop sizes too, from 1280 to 2560 wide.

## Data and behavior

- Data is simulated in `_data/`. No server calls or backend.
- Bring to life only what the designer wants to try. Keep state local to the screen.
- A link to another screen is `/preview/<full path>` and stays in the same frame.

## Verification

Run `npx vue-lint <changed files>` and fix every error before showing the screen. The rules are listed in `system/guides/RULES.md` under "Checked automatically". Never work around one: no `eslint-disable`, no raw element dressed up as a component, no rule change. When a rule blocks the design, the system is missing a component or token, so add it with the `design-system-component` skill.

The preview address is `/preview/<full path>`. Load `http://localhost:3000/preview/<area>/<feature>/<round>/<screen>` (with `?state=<state>` for each of its states) and check both the look and what you brought to life. Check it in the background, without opening a browser beside the chat: the designer already sees the screen on the board. Show the preview only when the designer asks for it.
