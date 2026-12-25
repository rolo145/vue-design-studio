---
name: design-iteration
description: Use when the designer asks to iterate on designs, add variants, start a new round, pick designs to continue with, or write notes on a canvas.
---

# Design iteration

## How iteration works

- By default, iterate on the existing screen: change that file in place. Do not create a new screen or round unless the designer asks for one.
- Before you touch any file, say in one sentence what you will do, naming the screens: "I'll change `01/b` in place", "I'll add `b-wide` under `01/b` in round 01", or "I'll start round `03-nav` from `02/a` and `02/c`". Then do exactly that.
- The designer decides what changes. Touch only the screens they name, and only what they ask for.
- The designer decides how many designs to make. If they do not give a number, make one. States of a screen stay in that screen's state switch, not in frames of their own (the `design-screen` skill).
- When they ask for another screen, duplicate or variant to compare, add it to the current round. When it is a variant of an existing screen, record that screen in `sources` of the round's `round.json` (`"b-wide": "01/b"`): the board places the variant under its source and labels it "from b".
- Name a variant after what makes it different (`b-wide`, `b-no-icons`), not `b2`.
- When they ask for a new round or say they are moving on, create a new round with the next number: copy the sources they name into it and change them there, leaving the earlier round as it was.
- If it is unclear whether they want a change in place or a new screen, ask.
- When the designer says "take b and d", look in the latest round unless they say otherwise.

## Status

A screen in a round can be `chosen`, `approved` or `rejected`. The board shows it on the frame: approved frames get a green outline, rejected ones fade and do not load until the designer clicks them, and the designer can hide them from the board. The designer sets it in the frame header, or asks you to. It lives in `status` in the round's `round.json`, keyed like `sources`:

```json
{ "status": { "b": "chosen", "d": "chosen", "a": "rejected" } }
```

- "Take b and d", "I like b": mark them `chosen`. Mark others `rejected` only when the designer says so ("not a", "drop the rest").
- "Approved", "this is it", "build this": `approved`, the design is ready to build in the app.
- A screen with no status is undecided. Remove the key to clear it.
- Before you start a new round, read `status`: start from the `chosen` and `approved` screens unless the designer names others, and never from `rejected` ones.
- A status is the designer's decision. Never set one they did not express, and keep the **Chosen** part of `log.md` in step with it.

## Canvases and rounds

- A canvas is a feature folder. Rounds are named `01`, `02-name` (a number, optionally a dash and a name).
- Write the title, description and `sources` to `designs/<area>/<feature>/<round>/round.json`:

```json
{
  "title": "Simpler sign-in",
  "description": "Fewer fields, one button.",
  "sources": { "b-v2": "01/b" },
  "status": { "b": "chosen" }
}
```

  A key in `sources` is a screen in this round; the value is the source id `<round>/<screen>`, in an earlier round or in this one.
- The screen size belongs to the canvas, not to a round: see Board layout.
- Notes are `.md` files, each shown as a card on the board (see Notes on the board).

## Log

Every canvas keeps `log.md` in its folder: why the design is the way it is. The studio lists it under Files in the list on the left; it is not a card on the board. Write it in the language the designer writes in, the part names too (in Slovak: **Zadanie**, **Skúšané**, **Vybrané**).

- One section per step: a new round, or a change in place the designer asked for. A round's heading starts with its folder name (`## 02-logo · Logo`); a change in place gets a short heading of its own (`## Sign-in · without password`). Before you finish a turn, a hook checks that every round has its section, and `npm test` checks it too.
- When you create a round or start a change in place, append its section. When the designer picks, fill in its **Chosen**, also later, when they pick in a later step.
- Other sections stay as they are.

A section has exactly these parts:

```markdown
## 02-logo · Logo

**Asked:** what the designer wanted, short, in their words where they are short.
**Tried:**
- `a-corners`: one line per screen or option, what makes it different. A dropped one ends with why: "Dropped: too busy."
**Chosen:** what they picked and why, in one or two sentences, or a short list of the decisions; "—" until they pick.
```

It leaves out what the screens and git show: sizes, spacing, colors, component and file names of fixes, comment IDs and commands. Small fixes ("move it", "add padding") get no line.

## Board layout

- Do not edit `board.json` for new screens or rounds; placement is automatic. Each round fills rows of four frames; a variant with a source in the same round goes under that source; a new round starts below everything.
- The board marks screens the designer has not seen since they were added or changed, so a change in place is easy to find. In your reply, still list every screen you changed or added.
- Do not move existing frames unless the designer asks.
- A frame is the screen at the canvas size: `viewport` in `board.json` (`"viewport": { "width": 1280, "height": 800 }`), 1440 × 900 when it is missing. Every frame of every round on the canvas has it. The designer switches it from the size button at the top right of the board; the board resizes all frames and moves the frames around them.
- When the designer names a size ("design it for 1280"), set `viewport` in `board.json` and leave the frames as they are; the board resizes them. To compare sizes, put the screens on separate canvases.
- Never edit `width` or `height` in `board.json`: the board puts them back to the canvas size. A longer screen scrolls inside its frame.

## Deleted screens

The designer deletes a screen from its ⋯ menu on the board. It goes to the canvas's trash, `<canvas>/.trash/<id>/`, with its note (`.md`) and its comments (`comments.json`); `deleted.json` names the screen and where its frame stood. The studio does not list the trash.

- When the designer asks for a deleted screen back, move its `.vue` and `.md` back to where `deleted.json` says, add the comments from the entry's `comments.json` back to the canvas's `comments.json`, and remove the entry. If a screen of that name exists again, ask first.
- Never delete a screen yourself unless the designer asks; then move it to the trash the same way instead of removing the file.
- A note the designer deletes from its card's ⋯ menu goes to the trash the same way, alone; `deleted.json` names the note. Bring it back the same way when asked.
- Do not empty the trash unless the designer asks.

## Notes on the board

A note is one `.md` file in words: why a design is the way it is, or a detail that is not visible on the screen. The board shows each note as a card titled by its first heading, as tall as a frame; a longer text scrolls in it. The designer writes notes too, on the board (Add note in a frame's ⋯ menu, a double click on a card to change it). Write a note only when the designer asks for one, in the language they write in, and nothing but the text: no code, no images. Change a note the designer wrote only when they ask.

- For one screen: `<round>/<screen>.md` beside `<round>/<screen>.vue` (`02/b-wide.md`). Its card stands right of the frame, with a line to it, and moves with it. A screen can have more notes: `<round>/<screen>.<name>.md` (`02/b-wide.states.md`); each goes under the one before, in one column. The card is titled by the note's first heading, so start every note with one.
- Free, for a round: any other name in the round's folder (`02/why-cards.md`). Its card stands left of the round's first row.
- Free, for the whole canvas: in the canvas folder (`brief.md`). Its card stands left of the first row. `log.md` is the exception: it is not on the board.
- The board places a new card itself and keeps it where the designer drags it, at the size they drag its corner to. Do not write note places or sizes into `board.json`.
- A note describes the screen as it is: when you change the screen, update its note too. Removing the file removes the card.

## Comments

The designer leaves comments on frames. They are in `designs/<area>/<feature>/comments.json`:

```json
{
  "comments": [
    {
      "id": "f2fd9749",
      "screen": "01/a-list",
      "x": 508,
      "y": 148,
      "state": "Upload failed",
      "text": "The Recent heading is too big",
      "status": "open",
      "createdAt": "2026-11-09T16:53:56.160Z"
    }
  ]
}
```

- `screen` is the screen id in the canvas; `x` and `y` are pixels from the top-left corner of the screen's page as if it were scrolled to the top (scroll positions inside the page are added), so they point at the element they mean.
- `state` is the state of the screen the designer was looking at (its state switch); a comment without one was left in the first state. The board shows a comment only in its state. Load the preview in that state, `/preview/<path>?state=<state>`, to see what is there, in the background, without opening a browser beside the chat.
- Before changing a screen, read its open comments. When the designer says "go through the comments" or "fix the comments", work through every open comment on the canvas they name, oldest first.
- A comment is a request like any other: change only what it asks, in place, following the rules of this skill. If it is unclear or conflicts with the design system, ask instead of guessing.
- When you have addressed a comment, set `"status": "resolved"` and add `"reply"` with one sentence on what you changed. If you did not change anything, keep it `open` and write in `reply` why.
- Never delete comments and never change `text`, `x`, `y`, `state` or `createdAt`; those are the designer's. When you rename or remove a state, tell the designer which open comments were left in it. Keep the file valid JSON.
- When you copy a screen into a new round, its comments stay with the old screen.
