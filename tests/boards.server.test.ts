import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { loadBoard, readCanvasNotes, readNote, saveBoard, setBoardViewport, writeCanvasNote } from "../server/utils/boards";

let root: string;
const boardFile = () => join(root, "designs/sample/board.json");

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
  await mkdir(join(root, "designs/sample/_data"), { recursive: true });
  await mkdir(join(root, "designs/_hidden"), { recursive: true });
  await writeFile(join(root, "designs/sample/overview.vue"), "");
  await writeFile(join(root, "designs/sample/_helper.vue"), "");
});

describe("loadBoard", () => {
  it("creates board.json with every screen", async () => {
    const board = await loadBoard(root, "sample");
    expect(board.frames.map((f) => f.screen)).toEqual(["overview"]);
    expect(JSON.parse(await readFile(boardFile(), "utf8")).frames).toHaveLength(1);
  });

  it("fails with 404 for a missing folder", async () => {
    await expect(loadBoard(root, "missing")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("fails with 422 on a broken file and leaves it untouched", async () => {
    await writeFile(boardFile(), "{broken");
    await expect(loadBoard(root, "sample")).rejects.toMatchObject({ statusCode: 422 });
    expect(await readFile(boardFile(), "utf8")).toBe("{broken");
  });
});

describe("setBoardViewport", () => {
  it("writes the canvas size and resizes every frame", async () => {
    await setBoardViewport(root, "sample", { width: 1920, height: 1080 });
    const stored = JSON.parse(await readFile(boardFile(), "utf8"));
    expect(stored.viewport).toEqual({ width: 1920, height: 1080 });
    expect(stored.frames).toEqual([{ screen: "overview", x: 0, y: 0, width: 1920, height: 1080 }]);
  });

  it("keeps the size when moved frames are saved", async () => {
    await setBoardViewport(root, "sample", { width: 1280, height: 800 });
    await saveBoard(root, "sample", { frames: [{ screen: "overview", x: 5, y: 6, width: 1280, height: 800 }] });
    expect(await loadBoard(root, "sample")).toEqual({
      viewport: { width: 1280, height: 800 },
      frames: [{ screen: "overview", x: 5, y: 6, width: 1280, height: 800 }],
    });
  });

  it("fails with 404 for a missing folder", async () => {
    await expect(setBoardViewport(root, "missing", { width: 1920, height: 1080 })).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("saveBoard", () => {
  const frame = { screen: "overview", x: 5, y: 6, width: 1440, height: 900 };

  it("writes positions", async () => {
    await saveBoard(root, "sample", { frames: [frame] });
    expect((await loadBoard(root, "sample")).frames).toEqual([frame]);
  });

  it("refuses to overwrite a broken file", async () => {
    await writeFile(boardFile(), "{broken");
    await expect(saveBoard(root, "sample", { frames: [frame] })).rejects.toMatchObject({ statusCode: 422 });
    expect(await readFile(boardFile(), "utf8")).toBe("{broken");
  });
});

describe("nested canvases", () => {
  beforeEach(async () => {
    await mkdir(join(root, "designs/settings/auth/01-start"), { recursive: true });
    await mkdir(join(root, "designs/settings/auth/02"), { recursive: true });
    await writeFile(join(root, "designs/settings/auth/01-start/a.vue"), "");
    await writeFile(join(root, "designs/settings/auth/02/c.vue"), "");
    await writeFile(join(root, "designs/settings/auth/notes.md"), "Hello");
  });

  it("loads a board by path with round identifiers", async () => {
    const board = await loadBoard(root, "settings/auth");
    expect(board.frames.map((f) => [f.screen, f.x, f.y])).toEqual([["01-start/a", 0, 0], ["02/c", 0, 1100]]);
    expect(JSON.parse(await readFile(join(root, "designs/settings/auth/board.json"), "utf8")).frames).toHaveLength(2);
  });

  it("saves a board by path", async () => {
    const frame = { screen: "02/c", x: 5, y: 6, width: 1440, height: 900 };
    await loadBoard(root, "settings/auth");
    await saveBoard(root, "settings/auth", { frames: [frame] });
    expect((await loadBoard(root, "settings/auth")).frames.find((f) => f.screen === "02/c")).toEqual(frame);
  });

  it("returns an empty board for a folder that is not a canvas and writes nothing", async () => {
    expect(await loadBoard(root, "settings")).toEqual({ frames: [] });
    expect(await readFile(join(root, "designs/settings/board.json"), "utf8").catch(() => null)).toBeFalsy();
  });

  it("fails with 404 for a missing nested folder", async () => {
    await expect(loadBoard(root, "settings/missing")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("reads a note without the suffix", async () => {
    expect(await readNote(root, "settings/auth/notes")).toBe("Hello");
  });

  it("returns null for missing, hidden or round-folder notes", async () => {
    await writeFile(join(root, "designs/settings/auth/_skryta.md"), "x");
    await writeFile(join(root, "designs/settings/auth/02/inside.md"), "x");
    expect(await readNote(root, "settings/auth/missing")).toBeFalsy();
    expect(await readNote(root, "settings/auth/_skryta")).toBeFalsy();
    expect(await readNote(root, "settings/auth/02/inside")).toBeFalsy();
  });
});

describe("notes on the board", () => {
  it("places the canvas's and its rounds' notes and reads their text", async () => {
    await mkdir(join(root, "designs/notes/02"), { recursive: true });
    await writeFile(join(root, "designs/notes/02/a.vue"), "");
    await writeFile(join(root, "designs/notes/02/a.md"), "# Why a");
    await writeFile(join(root, "designs/notes/brief.md"), "# Brief");

    const board = await loadBoard(root, "notes");

    expect(board.notes?.map((place) => place.note).sort()).toEqual(["02/a", "brief"]);
    expect(await readCanvasNotes(root, "notes")).toEqual([
      { id: "brief", text: "# Brief" },
      { id: "02/a", text: "# Why a" },
    ]);
  });

  it("keeps a moved note where the designer left it", async () => {
    await mkdir(join(root, "designs/notes/02"), { recursive: true });
    await writeFile(join(root, "designs/notes/02/a.vue"), "");
    await writeFile(join(root, "designs/notes/brief.md"), "");
    const board = await loadBoard(root, "notes");

    await saveBoard(root, "notes", { ...board, notes: [{ note: "brief", x: 5, y: 6 }] });

    expect((await loadBoard(root, "notes")).notes).toEqual([{ note: "brief", x: 5, y: 6 }]);
  });
});

describe("writing notes from the board", () => {
  beforeEach(async () => {
    await mkdir(join(root, "designs/notes/02"), { recursive: true });
    await writeFile(join(root, "designs/notes/02/a.vue"), "");
  });

  it("creates a screen's first note, then names the next by its title", async () => {
    expect(await writeCanvasNote(root, "notes", { screen: "02/a", text: "# Why a" })).toEqual({ note: "02/a" });
    expect(await writeCanvasNote(root, "notes", { screen: "02/a", text: "# States" })).toEqual({ note: "02/a.states" });
    expect(await readFile(join(root, "designs/notes/02/a.states.md"), "utf8")).toBe("# States\n");
  });

  it("changes the text of a note that exists, and refuses one that does not", async () => {
    await writeCanvasNote(root, "notes", { screen: "02/a", text: "# Why a" });
    await writeCanvasNote(root, "notes", { note: "02/a", text: "# Why a\n\nBecause.\n" });
    expect(await readFile(join(root, "designs/notes/02/a.md"), "utf8")).toBe("# Why a\n\nBecause.\n");
    await expect(writeCanvasNote(root, "notes", { note: "../../x", text: "x" })).rejects.toMatchObject({ statusCode: 404 });
    await expect(writeCanvasNote(root, "notes", { screen: "02/zz", text: "x" })).rejects.toMatchObject({ statusCode: 404 });
  });
});
