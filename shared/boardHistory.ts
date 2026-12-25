// Undo and redo of frame moves on a board. Each entry is one drag of one frame, so undoing it
// touches only that frame and leaves changes made elsewhere (another agent, another tab) alone.
export type Point = { x: number; y: number };
export type FrameMove = { screen: string; from: Point; to: Point };

export const HISTORY_LIMIT = 100;

export function createMoveHistory(limit = HISTORY_LIMIT) {
  let done: FrameMove[] = [];
  let undone: FrameMove[] = [];

  return {
    record(move: FrameMove) {
      if (move.from.x === move.to.x && move.from.y === move.to.y) {
        return;
      }
      done = [...done, move].slice(-limit);
      undone = [];
    },
    // Returns the move to revert; place the frame at its `from`.
    undo(): FrameMove | null {
      const move = done.at(-1);
      if (!move) {
        return null;
      }
      done = done.slice(0, -1);
      undone = [...undone, move];
      return move;
    },
    // Returns the move to repeat; place the frame at its `to`.
    redo(): FrameMove | null {
      const move = undone.at(-1);
      if (!move) {
        return null;
      }
      undone = undone.slice(0, -1);
      done = [...done, move];
      return move;
    },
    clear() {
      done = [];
      undone = [];
    },
  };
}

export type UndoKey = "undo" | "redo" | null;

// ⌘Z / Ctrl+Z undoes; ⇧⌘Z / Ctrl+Shift+Z and Ctrl+Y redo.
export function undoKey(event: { key: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }): UndoKey {
  if (!(event.metaKey || event.ctrlKey) || event.altKey) {
    return null;
  }
  const key = event.key.toLowerCase();
  if (key === "z") {
    return event.shiftKey ? "redo" : "undo";
  }
  if (key === "y" && event.ctrlKey && !event.shiftKey) {
    return "redo";
  }
  return null;
}
