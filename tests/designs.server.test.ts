import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { findNode } from "../shared/designTree";
import { scanDesigns } from "../server/utils/designs";

let root: string;

async function put(path: string, text = "") {
  const file = join(root, "designs", path);
  await mkdir(join(file, ".."), { recursive: true });
  await writeFile(file, text);
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
});

describe("scanDesigns", () => {
  it("returns nothing when designs/ is missing", async () => {
    expect(await scanDesigns(root)).toEqual([]);
  });

  it("builds the tree with numeric round order", async () => {
    await put("settings/auth/board.json", "{}");
    await put("settings/auth/notes.md");
    await put("settings/auth/01/round.json", JSON.stringify({ title: "First", description: "d" }));
    await put("settings/auth/01/a.vue");
    await put("settings/auth/01/b.vue");
    await put("settings/auth/10/a.vue");
    await put("settings/auth/02-x/c.vue");
    await put("settings/logout/x.vue");
    await put("sample/p.vue");
    const tree = await scanDesigns(root);
    expect(tree.map((n) => n.name)).toEqual(["sample", "settings"]);
    const settings = tree[1]!;
    expect(settings.isCanvas).toBeFalsy();
    expect(settings.children.map((n) => n.path)).toEqual(["settings/auth", "settings/logout"]);
    expect(settings.screens).toBe(5);
    const auth = findNode(tree, "settings/auth")!;
    expect(auth.isCanvas).toBeTruthy();
    expect(auth.notes).toEqual(["notes"]);
    expect(auth.rounds.map((r) => r.name)).toEqual(["01", "02-x", "10"]);
    expect(auth.rounds[0]).toMatchObject({ title: "First", description: "d", screens: ["01/a", "01/b"], invalid: false });
    expect(auth.rounds[2]).toMatchObject({ title: "Round 10", screens: ["10/a"] });
    expect(tree[0]!.rounds).toEqual([{ name: null, title: "Screens", description: "", invalid: false, screens: ["p"], sources: {}, modified: { p: expect.any(Number) } }]);
  });

  it("puts the implicit round first on a mixed canvas", async () => {
    await put("m/flat.vue");
    await put("m/01/a.vue");
    const [node] = await scanDesigns(root);
    expect(node!.rounds.map((r) => r.name)).toEqual([null, "01"]);
    expect(node!.screens).toBe(2);
  });

  it("treats numeric folders in designs/ as folders", async () => {
    await put("2024/x.vue");
    const [node] = await scanDesigns(root);
    expect(node!.name).toBe("2024");
    expect(node!.isCanvas).toBeTruthy();
    expect(node!.rounds[0]!.name).toBeNull();
  });

  it("hides helper entries and keeps md inside rounds out of notes", async () => {
    await put("_hidden/a.vue");
    await put("n/_p.vue");
    await put("n/a.vue");
    await put("n/board.json", "{}");
    await put("n/01/readme.md");
    await put("n/01/z.vue");
    const tree = await scanDesigns(root);
    expect(tree.map((n) => n.name)).toEqual(["n"]);
    expect(tree[0]!.notes).toEqual([]);
    expect(tree[0]!.rounds.flatMap((r) => r.screens)).toEqual(["a", "01/z"]);
  });

  it("keeps same screen names in different rounds", async () => {
    await put("n/01/a.vue");
    await put("n/10/a.vue");
    const [node] = await scanDesigns(root);
    expect(node!.rounds.flatMap((r) => r.screens)).toEqual(["01/a", "10/a"]);
  });

  it("filters sources to existing screens", async () => {
    await put("n/01/a.vue");
    await put("n/02-x/c.vue");
    await put("n/02-x/d.vue");
    await put("n/02-x/round.json", JSON.stringify({ sources: { c: "01/a", d: "01/missing", bad: "01/a" } }));
    const [node] = await scanDesigns(root);
    expect(node!.rounds[1]!.sources).toEqual({ "02-x/c": "01/a" });
  });

  it("survives a broken round.json", async () => {
    await put("n/01/round.json", "{bad");
    await put("n/01/a.vue");
    const [node] = await scanDesigns(root);
    expect(node!.rounds[0]).toMatchObject({ invalid: true, title: "Round 1", screens: ["01/a"] });
  });

  it("reports the newest .vue mtime recursively", async () => {
    await put("p/c/a.vue");
    const [node] = await scanDesigns(root);
    expect(node!.updatedAt).toBeGreaterThan(0);
    expect(node!.children[0]!.updatedAt).toBe(node!.updatedAt);
    await put("e/readme.md");
    expect((await scanDesigns(root)).find((n) => n.name === "e")!.updatedAt).toBe(0);
  });
});

describe("scanDesigns edge cases", () => {
  it("drops a source pointing at itself", async () => {
    await put("e/01/a.vue");
    await put("e/02/b.vue");
    await put("e/02/round.json", JSON.stringify({ sources: { b: "02/b", a: "01/a" } }));
    const node = findNode(await scanDesigns(root), "e");
    expect(node!.rounds[1]!.sources).toEqual({});
  });

  it("treats a blank title as absent", async () => {
    await put("t/01/a.vue");
    await put("t/01/round.json", JSON.stringify({ title: "   " }));
    const node = findNode(await scanDesigns(root), "t");
    expect(node!.rounds[0]!.title).toBe("Round 1");
  });

  it("ignores directories named like screens or notes", async () => {
    await put("d/real.vue");
    await put("d/x.vue/inner.txt");
    await put("d/y.md/inner.txt");
    const node = findNode(await scanDesigns(root), "d");
    expect(node!.rounds[0]!.screens).toEqual(["real"]);
    expect(node!.notes).toEqual([]);
  });
});
