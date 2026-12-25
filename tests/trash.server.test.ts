import { mkdir, mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { loadBoard } from "../server/utils/boards";
import { deleteNote, deleteScreen, restoreNote, restoreScreen } from "../server/utils/trash";

let root: string;
const canvas = () => join(root, "designs/home");

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
  await mkdir(join(canvas(), "02"), { recursive: true });
  await writeFile(join(canvas(), "02/a.vue"), "<template><main>a</main></template>");
  await writeFile(join(canvas(), "02/b.vue"), "<template><main>b</main></template>");
  await writeFile(join(canvas(), "02/b.md"), "# Why b");
  await writeFile(join(canvas(), "02/b.states.md"), "# States of b");
  await writeFile(join(canvas(), "comments.json"), JSON.stringify({ comments: [
    { id: "c1", screen: "02/a", x: 1, y: 1, text: "keep", status: "open", createdAt: "2026-12-01T00:00:00.000Z" },
    { id: "c2", screen: "02/b", x: 2, y: 2, text: "goes", status: "open", createdAt: "2026-12-02T00:00:00.000Z" },
  ] }));
});

describe("deleting a screen", () => {
  it("moves it with its note and comments to the trash, and the board drops it", async () => {
    await loadBoard(root, "home");

    const { trash } = await deleteScreen(root, "home", "02/b");

    expect(await readdir(join(canvas(), "02"))).toEqual(["a.vue"]);
    expect((await readdir(join(canvas(), ".trash", trash, "02"))).sort()).toEqual(["b.md", "b.states.md", "b.vue"]);
    expect(JSON.parse(await readFile(join(canvas(), "comments.json"), "utf8")).comments.map((c: { id: string }) => c.id)).toEqual(["c1"]);
    expect((await loadBoard(root, "home")).frames.map((frame) => frame.screen)).toEqual(["02/a"]);
  });

  it("brings it back with its comments, its frame and its note where they stood", async () => {
    const before = await loadBoard(root, "home");
    const { trash } = await deleteScreen(root, "home", "02/b");
    await loadBoard(root, "home");

    expect(await restoreScreen(root, "home", trash)).toEqual({ screen: "02/b" });

    expect((await readdir(join(canvas(), "02"))).sort()).toEqual(["a.vue", "b.md", "b.states.md", "b.vue"]);
    expect(JSON.parse(await readFile(join(canvas(), "comments.json"), "utf8")).comments.map((c: { id: string }) => c.id).sort()).toEqual(["c1", "c2"]);
    const after = await loadBoard(root, "home");
    expect(after.frames.find((frame) => frame.screen === "02/b")).toEqual(before.frames.find((frame) => frame.screen === "02/b"));
    expect(after.notes).toEqual(before.notes);
    expect(await readdir(join(canvas(), ".trash"))).toEqual([]);
  });

  it("refuses a screen that is not on the canvas, and a restore over a new screen of the same name", async () => {
    await expect(deleteScreen(root, "home", "02/x")).rejects.toMatchObject({ statusCode: 404 });
    const { trash } = await deleteScreen(root, "home", "02/b");
    await writeFile(join(canvas(), "02/b.vue"), "");
    await expect(restoreScreen(root, "home", trash)).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe("deleting a note", () => {
  it("moves only the note to the trash and brings it back where its card stood", async () => {
    const before = await loadBoard(root, "home");
    const { trash } = await deleteNote(root, "home", "02/b");

    expect((await readdir(join(canvas(), "02"))).sort()).toEqual(["a.vue", "b.states.md", "b.vue"]);
    expect((await loadBoard(root, "home")).notes?.map((place) => place.note)).toEqual(["02/b.states"]);

    expect(await restoreNote(root, "home", trash)).toEqual({ note: "02/b" });
    expect((await loadBoard(root, "home")).notes).toEqual(before.notes);
  });

  it("refuses a note that is not on the canvas", async () => {
    await expect(deleteNote(root, "home", "02/a")).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("a tampered trash entry", () => {
  it("brings back only notes of the screen itself", async () => {
    const { trash } = await deleteScreen(root, "home", "02/b");
    const entry = join(canvas(), ".trash", trash, "deleted.json");
    const saved = JSON.parse(await readFile(entry, "utf8"));
    saved.notes.push({ id: "../../outside", place: null }, { id: "02/a", place: null });
    await writeFile(entry, JSON.stringify(saved));
    await writeFile(join(canvas(), ".trash", trash, "02/a.md"), "# not b's");

    await restoreScreen(root, "home", trash);

    expect((await readdir(join(canvas(), "02"))).sort()).toEqual(["a.vue", "b.md", "b.states.md", "b.vue"]);
  });
});
