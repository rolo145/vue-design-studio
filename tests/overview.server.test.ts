import { mkdir, mkdtemp, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { listRecentCanvases, listRecentDesigns, systemOverview } from "../server/utils/overview";

let root: string;

async function screen(folder: string, name: string, source: string, seconds: number) {
  await mkdir(join(root, "designs", folder), { recursive: true });
  const path = join(root, "designs", folder, `${name}.vue`);
  await writeFile(path, source);
  await utimes(path, seconds, seconds);
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
});

describe("listRecentDesigns", () => {
  it("sorts folders by their newest screen and counts screens", async () => {
    await screen("old", "a", "", 100);
    await screen("fresh", "a", "", 200);
    await screen("fresh", "b", "", 300);
    expect(await listRecentDesigns(root)).toEqual([
      { name: "fresh", screens: 2, updatedAt: 300000 },
      { name: "old", screens: 1, updatedAt: 100000 },
    ]);
  });

  it("ignores board.json so moving a frame does not reorder folders", async () => {
    await screen("a", "x", "", 100);
    await writeFile(join(root, "designs/a/board.json"), "{}");
    expect((await listRecentDesigns(root))[0]?.updatedAt).toBe(100000);
  });

  it("returns root nodes with recursive screen counts", async () => {
    await screen("settings/auth/01", "a", "", 100);
    await screen("settings/auth/02-x", "b", "", 300);
    await screen("settings/profile", "c", "", 200);
    await screen("other", "d", "", 50);
    expect(await listRecentDesigns(root)).toEqual([
      { name: "settings", screens: 3, updatedAt: 300000 },
      { name: "other", screens: 1, updatedAt: 50000 },
    ]);
  });

  it("returns nothing without designs", async () => {
    expect(await listRecentDesigns(root)).toEqual([]);
  });
});

describe("listRecentCanvases", () => {
  it("lists canvases newest first with their latest round", async () => {
    await screen("area/old/01", "a", "", 100);
    await screen("area/new/01", "a", "", 200);
    await screen("area/new/02-better", "b", "", 300);
    await writeFile(join(root, "designs/area/new/02-better/round.json"), JSON.stringify({ title: "Better" }));
    expect(await listRecentCanvases(root)).toEqual([
      { path: "area/new", round: "Round 2 · Better", updatedAt: 300000 },
      { path: "area/old", round: "Round 1", updatedAt: 100000 },
    ]);
  });

  it("leaves out empty folders and shows no round for flat screens", async () => {
    await mkdir(join(root, "designs/empty"), { recursive: true });
    await screen("flat", "a", "", 100);
    expect(await listRecentCanvases(root)).toEqual([{ path: "flat", round: "", updatedAt: 100000 }]);
  });
});

describe("systemOverview", () => {
  beforeEach(async () => {
    await mkdir(join(root, "system/components"), { recursive: true });
    await mkdir(join(root, "system/docs"), { recursive: true });
    await writeFile(join(root, "system/components/Button.vue"), "");
    await writeFile(join(root, "system/components/Input.vue"), "");
    await writeFile(join(root, "system/docs/Button.md"), "");
  });

  it("counts components and documented components", async () => {
    const overview = await systemOverview(root);
    expect(overview).toMatchObject({ components: 2, documented: 1 });
    expect(overview).not.toHaveProperty("tokens");
  });

  it("lists folders with the number of screens using the system", async () => {
    await screen("a", "x", "<Button />", 1);
    await screen("a", "y", "<Input />", 1);
    await screen("a", "z", "<div />", 1);
    await screen("b", "x", "<div />", 1);
    expect((await systemOverview(root)).usedIn).toEqual([{ folder: "a", screens: 2 }]);
  });

  it("counts screens across rounds and subfolders by root folder", async () => {
    await screen("settings/auth/01", "x", "<Button />", 1);
    await screen("settings/auth/02", "y", "<Input />", 1);
    await screen("settings/profile", "z", "<Button />", 1);
    await screen("settings/profile", "w", "<div />", 1);
    await screen("plain", "q", "<div />", 1);
    expect((await systemOverview(root)).usedIn).toEqual([{ folder: "settings", screens: 3 }]);
  });

  it("handles an empty studio", async () => {
    await mkdir(join(root, "empty"));
    expect(await systemOverview(join(root, "empty"))).toEqual({ components: 0, documented: 0, usedIn: [] });
  });
});
