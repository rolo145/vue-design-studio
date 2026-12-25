import { describe, expect, it } from "vitest";
import { createMoveHistory, undoKey } from "../shared/boardHistory";

const move = (screen: string, fromX: number, toX: number) => ({ screen, from: { x: fromX, y: 0 }, to: { x: toX, y: 0 } });
const key = (k: string, mods: Partial<{ metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) =>
  ({ key: k, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...mods });

describe("createMoveHistory", () => {
  it("undoes and redoes moves in order", () => {
    const history = createMoveHistory();
    history.record(move("a", 0, 10));
    history.record(move("b", 0, 20));
    expect(history.undo()).toEqual(move("b", 0, 20));
    expect(history.undo()).toEqual(move("a", 0, 10));
    expect(history.undo()).toBeNull();
    expect(history.redo()).toEqual(move("a", 0, 10));
    expect(history.redo()).toEqual(move("b", 0, 20));
    expect(history.redo()).toBeNull();
  });

  it("ignores a move that ended where it started", () => {
    const history = createMoveHistory();
    history.record(move("a", 5, 5));
    expect(history.undo()).toBeNull();
  });

  it("drops the redo stack on a new move", () => {
    const history = createMoveHistory();
    history.record(move("a", 0, 10));
    history.undo();
    history.record(move("b", 0, 20));
    expect(history.redo()).toBeNull();
  });

  it("keeps only the last moves up to the limit", () => {
    const history = createMoveHistory(2);
    history.record(move("a", 0, 1));
    history.record(move("b", 0, 2));
    history.record(move("c", 0, 3));
    expect(history.undo()?.screen).toBe("c");
    expect(history.undo()?.screen).toBe("b");
    expect(history.undo()).toBeNull();
  });
});

describe("undoKey", () => {
  it("maps Mac and Windows shortcuts", () => {
    expect(undoKey(key("z", { metaKey: true }))).toBe("undo");
    expect(undoKey(key("z", { ctrlKey: true }))).toBe("undo");
    expect(undoKey(key("Z", { metaKey: true, shiftKey: true }))).toBe("redo");
    expect(undoKey(key("Z", { ctrlKey: true, shiftKey: true }))).toBe("redo");
    expect(undoKey(key("y", { ctrlKey: true }))).toBe("redo");
  });

  it("ignores other keys", () => {
    expect(undoKey(key("z"))).toBeNull();
    expect(undoKey(key("z", { metaKey: true, altKey: true }))).toBeNull();
    expect(undoKey(key("k", { metaKey: true }))).toBeNull();
  });
});
