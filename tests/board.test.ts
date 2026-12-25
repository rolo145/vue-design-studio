import { describe, expect, it } from "vitest";
import { canvasNotes, FRAME_GAP, isFrameSize, noteSize, parseBoard, placeNotes, sizeChoices, snapNote, reconcileBoard, resizeFrames, roundLabelPosition, serializeBoard, shouldApplyRemote } from "../shared/board";

const r = (...screens: string[]) => ({ screens });
const fr = (screen: string, x: number, y: number) => ({ screen, x, y, width: 1440, height: 900 });
const frameA = { screen: "a", x: 0, y: 40, width: 1440, height: 900 };

describe("reconcileBoard", () => {
  it("places a new screen right of the last frame with an 80 px gap", () => {
    expect(reconcileBoard({ frames: [frameA] }, [r("a", "b")]).frames[1])
      .toEqual({ screen: "b", x: 1520, y: 40, width: 1440, height: 900 });
  });

  it("starts an empty board at 0,0 and does not overlap new frames", () => {
    expect(reconcileBoard({ frames: [] }, [r("a", "b")]).frames.map((f) => [f.x, f.y])).toEqual([[0, 0], [1520, 0]]);
  });

  it("drops entries without a file and keeps existing positions", () => {
    expect(reconcileBoard({ frames: [frameA, { ...frameA, screen: "gone", x: 9000 }] }, [r("a")]).frames).toEqual([frameA]);
  });
});

describe("reconcileBoard rounds", () => {
  it("puts a new round below everything at the smallest x", () => {
    expect(reconcileBoard({ frames: [fr("01/a", 100, 0), fr("01/b", 300, 500)] }, [r("01/a", "01/b"), r("02/c")]).frames[2])
      .toEqual(fr("02/c", 100, 1600));
  });

  it("puts a new screen of an existing round right of that round", () => {
    expect(reconcileBoard({ frames: [fr("01/a", 0, 40)] }, [r("01/a", "01/b")]).frames[1]).toEqual(fr("01/b", 1520, 40));
  });

  it("stacks two new rounds in order", () => {
    const frames = reconcileBoard({ frames: [fr("01/a", 0, 0)] }, [r("01/a"), r("02/b"), r("03/c")]).frames;
    expect(frames[1]).toEqual(fr("02/b", 0, 1100));
    expect(frames[2]).toEqual(fr("03/c", 0, 2200));
  });

  it("keeps the rest of a new round beside its first frame", () => {
    const frames = reconcileBoard({ frames: [fr("01/a", 0, 0)] }, [r("01/a"), r("02/b", "02/c")]).frames;
    expect(frames[2]).toEqual(fr("02/c", 1520, 1100));
  });

  it("never moves existing positions", () => {
    const before = [fr("01/a", 7, 9), fr("01/b", 3000, 5)];
    const after = reconcileBoard({ frames: before }, [r("01/a", "01/b"), r("02/c")]).frames;
    expect(after.slice(0, 2)).toEqual(before);
  });
});

describe("reconcileBoard rows and variants", () => {
  const rs = (sources: Record<string, string>, ...screens: string[]) => ({ screens, sources });

  it("wraps a round's row after four frames", () => {
    const frames = reconcileBoard({ frames: [] }, [r("01/a", "01/b", "01/c", "01/d", "01/e", "01/f")]).frames;
    expect(frames.map((f) => [f.x, f.y])).toEqual([[0, 0], [1520, 0], [3040, 0], [4560, 0], [0, 980], [1520, 980]]);
  });

  it("puts a variant under its source in the same round", () => {
    const before = [fr("01/a", 0, 0), fr("01/b", 1520, 0), fr("01/c", 3040, 0)];
    expect(reconcileBoard({ frames: before }, [rs({ "01/b2": "01/b" }, "01/a", "01/b", "01/b2", "01/c")]).frames[3])
      .toEqual(fr("01/b2", 1520, 980));
  });

  it("stacks further variants of the same source", () => {
    const frames = reconcileBoard({ frames: [fr("01/b", 0, 0)] }, [rs({ "01/b2": "01/b", "01/b3": "01/b" }, "01/b", "01/b2", "01/b3")]).frames;
    expect(frames.slice(1).map((f) => [f.screen, f.x, f.y])).toEqual([["01/b2", 0, 980], ["01/b3", 0, 1960]]);
  });

  it("places a source before its variant whatever the names", () => {
    const frames = reconcileBoard({ frames: [] }, [rs({ "01/a-alt": "01/z" }, "01/a-alt", "01/z")]).frames;
    expect(frames.map((f) => [f.screen, f.x, f.y])).toEqual([["01/z", 0, 0], ["01/a-alt", 0, 980]]);
  });

  it("does not count variants in the row they hang under", () => {
    const before = [fr("01/a", 0, 0), fr("01/a2", 0, 980)];
    expect(reconcileBoard({ frames: before }, [rs({ "01/a2": "01/a" }, "01/a", "01/a2", "01/b")]).frames[2]).toEqual(fr("01/b", 1520, 0));
  });

  it("falls back to the round's row when a later round sits under the source", () => {
    const before = [fr("01/a", 0, 0), fr("02/x", 0, 1100)];
    expect(reconcileBoard({ frames: before }, [rs({ "01/a2": "01/a" }, "01/a", "01/a2"), r("02/x")]).frames[2]).toEqual(fr("01/a2", 1520, 0));
  });

  it("keeps a full row going right when a later round blocks the next row", () => {
    const before = [0, 1, 2, 3].map((i) => fr(`01/${i}`, i * 1520, 0)).concat(fr("02/x", 0, 1100));
    const round = r("01/0", "01/1", "01/2", "01/3", "01/4");
    expect(reconcileBoard({ frames: before }, [round, r("02/x")]).frames.find((f) => f.screen === "01/4")).toEqual(fr("01/4", 6080, 0));
  });

  it("never places a frame over a moved one", () => {
    const before = [fr("01/a", 0, 0), fr("02/x", 1600, 0)];
    const placed = reconcileBoard({ frames: before }, [r("01/a", "01/b"), r("02/x")]).frames[2]!;
    expect(placed.x).toBeGreaterThanOrEqual(1600 + 1440 + 80);
  });
});

describe("frame sizes", () => {
  const sized = (screen: string, x: number, y: number, width: number, height: number) => ({ screen, x, y, width, height });

  it("gives new frames the canvas viewport", () => {
    const frames = reconcileBoard({ viewport: { width: 1280, height: 800 }, frames: [] }, [r("01/a", "01/b")]).frames;
    expect(frames).toEqual([sized("01/a", 0, 0, 1280, 800), sized("01/b", 1360, 0, 1280, 800)]);
  });

  it("gives every frame of every round the canvas size and moves the frames around them", () => {
    const before = [fr("01/a", 0, 0), fr("01/b", 1520, 0), fr("02/c", 0, 1100)];
    const board = reconcileBoard({ viewport: { width: 1920, height: 1080 }, frames: before }, [r("01/a", "01/b"), r("02/c")]);
    expect(board.frames).toEqual([sized("01/a", 0, 0, 1920, 1080), sized("01/b", 2000, 0, 1920, 1080), sized("02/c", 0, 1280, 1920, 1080)]);
    expect(board.viewport).toEqual({ width: 1920, height: 1080 });
  });

  it("puts a frame of another size back to 1440 × 900 on a canvas without a viewport", () => {
    expect(reconcileBoard({ frames: [sized("a", 0, 0, 1280, 800)] }, [{ screens: ["a"] }]).frames).toEqual([fr("a", 0, 0)]);
  });

  it("moves frames right of a widened frame and rows below a taller row", () => {
    const before = [fr("01/a", 0, 0), fr("01/b", 1520, 0), fr("02/c", 0, 1100)];
    expect(resizeFrames(before, ["01/a"], { width: 1920, height: 1080 })).toEqual([
      sized("01/a", 0, 0, 1920, 1080), sized("01/b", 2000, 0, 1440, 900), sized("02/c", 0, 1280, 1440, 900),
    ]);
  });

  it("keeps rows below when another frame in the row stays taller", () => {
    const before = [fr("01/a", 0, 0), fr("01/b", 1520, 0), fr("02/c", 0, 1100)];
    expect(resizeFrames(before, ["01/a"], { width: 1280, height: 800 })).toEqual([
      sized("01/a", 0, 0, 1280, 800), sized("01/b", 1360, 0, 1440, 900), fr("02/c", 0, 1100),
    ]);
  });

  it("resizes a whole row and keeps its gaps", () => {
    const before = [fr("01/a", 0, 0), fr("01/b", 1520, 0), fr("01/c", 3040, 0)];
    expect(resizeFrames(before, ["01/a", "01/b", "01/c"], { width: 1280, height: 800 }).map((f) => f.x)).toEqual([0, 1360, 2720]);
  });

  it("adds the designer's monitor to the sizes, or marks the preset it matches", () => {
    expect(sizeChoices({ width: 1512, height: 982 }).map((s) => s.label)).toEqual(["Small laptop", "Laptop", "Your monitor", "Full HD", "QHD"]);
    expect(sizeChoices({ width: 2560, height: 1440 }).at(-1)!.label).toBe("Your monitor");
    expect(sizeChoices(null)).toHaveLength(4);
    expect(sizeChoices({ width: 6000, height: 3000 })).toHaveLength(4);
  });

  it.each([[{ width: 1280, height: 800 }, true], [{ width: 100, height: 800 }, false], [{ width: "1280", height: 800 }, false], [null, false]])("checks %j", (value, ok) => {
    expect(isFrameSize(value)).toBe(ok);
  });
});

describe("serializeBoard", () => {
  it("is stable: sorted frames, sorted keys, rounded numbers", () => {
    const board = { frames: [{ ...frameA, screen: "b", x: 1.4 }, frameA] };
    const text = serializeBoard(board);
    expect(text).toBe(serializeBoard(JSON.parse(text)));
    expect(JSON.parse(text).frames.map((f: { screen: string }) => f.screen)).toEqual(["a", "b"]);
    expect(Object.keys(JSON.parse(text).frames[0])).toEqual(["height", "screen", "width", "x", "y"]);
    expect(JSON.parse(text).frames[1].x).toBe(1);
  });
});

describe("parseBoard", () => {
  it("reads a valid board", () => {
    expect(parseBoard(JSON.stringify({ frames: [frameA] }))).toEqual({ frames: [frameA] });
    expect(parseBoard(JSON.stringify({ viewport: { width: 1920, height: 1080 }, frames: [frameA] })))
      .toEqual({ viewport: { width: 1920, height: 1080 }, frames: [frameA] });
    expect(parseBoard(JSON.stringify({ viewport: { width: 5 }, frames: [frameA] }))).toEqual({ frames: [frameA] });
  });

  it.each(["{missing json", "{\"frames\":[{\"screen\":\"a\"}]}", "{\"frames\":3}", "null"])("throws on %s", (text) => {
    expect(() => parseBoard(text)).toThrow();
  });
});

describe("shouldApplyRemote", () => {
  it("waits while dragging or saving", () => {
    expect(shouldApplyRemote({ dragging: true, saving: false, localText: "a", remoteText: "b" })).toBeFalsy();
    expect(shouldApplyRemote({ dragging: false, saving: true, localText: "a", remoteText: "b" })).toBeFalsy();
  });

  it("applies only a real change", () => {
    expect(shouldApplyRemote({ dragging: false, saving: false, localText: "a", remoteText: "b" })).toBeTruthy();
    expect(shouldApplyRemote({ dragging: false, saving: false, localText: "a", remoteText: "a" })).toBeFalsy();
  });
});

describe("roundLabelPosition", () => {
  const f = (screen: string, x: number, y: number) => ({ screen, x, y, width: 1440, height: 900 });

  it("uses the left edge of the top row", () => {
    expect(roundLabelPosition([f("a", 500, 0), f("b", 100, 0), f("c", 0, 900)])).toEqual({ x: 100, y: 0 });
  });

  it("returns null without frames", () => {
    expect(roundLabelPosition([])).toBeNull();
  });
});

describe("notes on the board", () => {
  const size = { width: 1440, height: 900 };
  const frame = (screen: string, x: number, y = 0) => ({ screen, x, y, width: 1440, height: 900 });

  it("finds a round's notes, for a screen of the same name or free, and the canvas's own", () => {
    const rounds = [{ name: "02", screens: ["02/a", "02/b"], notes: ["b", "why"] }];
    expect(canvasNotes(rounds, ["brief"])).toEqual([
      { id: "brief", screen: null, round: null },
      { id: "02/b", screen: "02/b", round: "02" },
      { id: "02/why", screen: null, round: "02" },
    ]);
  });

  it("puts a screen's note right of its frame and moves the rest of the row over", () => {
    const frames = [frame("02/a", 0), frame("02/b", 1520), frame("02/c", 3040)];
    const placed = placeNotes(frames, [], [{ id: "02/b", screen: "02/b", round: "02" }], size);
    expect(placed.notes).toEqual([{ note: "02/b", x: 3040, y: 0 }]);
    expect(placed.frames.map((item) => [item.screen, item.x])).toEqual([["02/a", 0], ["02/b", 1520], ["02/c", 3040 + noteSize(size).width + FRAME_GAP]]);
  });

  it("puts free notes left of the first row, one beside the other", () => {
    const frames = [frame("02/a", 0, 500)];
    const placed = placeNotes(frames, [], [
      { id: "brief", screen: null, round: null },
      { id: "scope", screen: null, round: null },
    ], size);
    const { width } = noteSize(size);
    expect(placed.notes).toEqual([
      { note: "brief", x: -width - FRAME_GAP, y: 500 },
      { note: "scope", x: -2 * (width + FRAME_GAP), y: 500 },
    ]);
  });

  it("leaves the canvas's log off the board", () => {
    expect(canvasNotes([{ name: "01", screens: ["01/a"] }], ["brief", "log"]).map((ref) => ref.id)).toEqual(["brief"]);
  });

  it("keeps where a note was moved and drops the place of a removed one", () => {
    const placed = placeNotes([frame("02/a", 0)], [{ note: "brief", x: 99, y: 99 }, { note: "gone", x: 0, y: 0 }], [{ id: "brief", screen: null, round: null }], size);
    expect(placed.notes).toEqual([{ note: "brief", x: 99, y: 99 }]);
  });

  it("keeps a resized card's size and gives room for it", () => {
    const places = [{ note: "brief", x: -2000, y: 0, width: 1800, height: 1200 }];
    const board = parseBoard(serializeBoard({ frames: [frame("02/a", 0)], notes: places }));
    expect(board.notes).toEqual(places);
    const placed = placeNotes(board.frames, board.notes ?? [], [
      { id: "brief", screen: null, round: null },
      { id: "scope", screen: null, round: null },
    ], size);
    expect(placed.notes[1]!.x).toBeLessThan(-2000 - noteSize(size).width);
    expect(() => parseBoard(JSON.stringify({ frames: [], notes: [{ note: "a", x: 0, y: 0, width: -1, height: 5 }] }))).toThrow();
  });

  it("stores the places in board.json and reads them back", () => {
    const board = { frames: [frame("a", 0)], notes: [{ note: "brief", x: -1232.4, y: 0 }] };
    expect(parseBoard(serializeBoard(board)).notes).toEqual([{ note: "brief", x: -1232, y: 0 }]);
    expect(JSON.parse(serializeBoard({ frames: [] }))).toEqual({ frames: [] });
    expect(() => parseBoard(JSON.stringify({ frames: [], notes: [{ note: "", x: 0, y: 0 }] }))).toThrow();
  });
});

describe("snapNote", () => {
  const frames = [{ x: 0, y: 0, width: 1440, height: 900 }];
  const size = { width: 1152, height: 900 };

  it("snaps the card's top to the row of frames and its side right of a frame", () => {
    expect(snapNote({ x: 1530, y: 14 }, size, frames, [], 24)).toEqual({ x: 1520, y: 0, guides: { x: 1520, y: 0 } });
  });

  it("snaps into a frame's column under it", () => {
    expect(snapNote({ x: -10, y: 990 }, size, frames, [], 24)).toEqual({ x: 0, y: 980, guides: { x: 0, y: 980 } });
  });

  it("leaves the card where it is away from every line", () => {
    expect(snapNote({ x: 3000, y: 2000 }, size, frames, [], 24)).toEqual({ x: 3000, y: 2000, guides: { x: null, y: null } });
  });
});

describe("several notes for one screen", () => {
  const size = { width: 1440, height: 900 };
  const frame = (screen: string, x: number, y = 0) => ({ screen, x, y, width: 1440, height: 900 });

  it("counts <screen>.<name>.md as a note of that screen", () => {
    const refs = canvasNotes([{ name: "02", screens: ["02/b", "02/b-wide"], notes: ["b.why", "b-wide", "b-wide.states", "other"] }], []);
    expect(refs.map((ref) => [ref.id, ref.screen])).toEqual([["02/b.why", "02/b"], ["02/b-wide", "02/b-wide"], ["02/b-wide.states", "02/b-wide"], ["02/other", null]]);
  });

  it("puts the second note of a screen under the first, in one column", () => {
    const placed = placeNotes([frame("02/b", 0)], [], [
      { id: "02/b", screen: "02/b", round: "02" },
      { id: "02/b.why", screen: "02/b", round: "02" },
    ], size);
    expect(placed.notes).toEqual([{ note: "02/b", x: 1520, y: 0 }, { note: "02/b.why", x: 1520, y: 900 + FRAME_GAP }]);
  });
});
