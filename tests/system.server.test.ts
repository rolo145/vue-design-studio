import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { listGuides, listSystem, readComponentsMenu, systemMenu } from "../server/utils/system";

const MISSING = join(tmpdir(), "neexistuje-vue-design-studio");

describe("listSystem", () => {
  it("joins components and documented entries, flagging missing docs", async () => {
    const root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
    await mkdir(join(root, "system/components/fields"), { recursive: true });
    await mkdir(join(root, "system/docs"), { recursive: true });
    await writeFile(join(root, "system/components/StatCard.vue"), "");
    await writeFile(join(root, "system/components/fields/Field.vue"), "");
    await writeFile(join(root, "system/docs/StatCard.md"), "");
    await writeFile(join(root, "system/docs/StatCard.examples.vue"), "");
    await writeFile(join(root, "system/docs/UButton.md"), "");

    expect(await listSystem(root)).toEqual([
      { name: "Field", hasDoc: false, group: "fields", internal: false },
      { name: "StatCard", hasDoc: true, group: "", internal: false },
      { name: "UButton", hasDoc: true, group: "", internal: false },
    ]);
  });

  it("groups by the first folder and reads the internal marker from the doc", async () => {
    const root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
    await mkdir(join(root, "system/components/data/table"), { recursive: true });
    await mkdir(join(root, "system/docs"), { recursive: true });
    await writeFile(join(root, "system/components/data/table/Table.vue"), "");
    await writeFile(join(root, "system/components/data/table/TableRow.vue"), "");
    await writeFile(join(root, "system/docs/TableRow.md"), "---\ntitle: Table row\ninternal: true\n---\n\nPart of Table.\n");
    await writeFile(join(root, "system/docs/Table.md"), "---\ntitle: Table\ninternal: false\n---\n");

    expect(await listSystem(root)).toEqual([
      { name: "Table", hasDoc: true, group: "data", internal: false },
      { name: "TableRow", hasDoc: true, group: "data", internal: true },
    ]);
  });

  it("returns nothing when system/ is missing", async () => {
    expect(await listSystem(MISSING)).toEqual([]);
  });
});

describe("listGuides", () => {
  it("lists the Markdown files of system/guides/, in the order of its menu.json, RULES.md first", async () => {
    const root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
    await mkdir(join(root, "system/guides"), { recursive: true });
    await writeFile(join(root, "system/guides/RULES.md"), "# Rules\n");
    await writeFile(join(root, "system/guides/WRITING.md"), "# Writing\n");
    await writeFile(join(root, "system/guides/ACCESS.md"), "# Access\n");
    await writeFile(join(root, "system/guides/menu.json"), JSON.stringify(["WRITING", "ACCESS"]));

    expect(await listGuides(root)).toEqual([
      { slug: "RULES", file: "system/guides/RULES.md", title: "Rules" },
      { slug: "WRITING", file: "system/guides/WRITING.md", title: "Writing" },
      { slug: "ACCESS", file: "system/guides/ACCESS.md", title: "Access" },
    ]);
  });

  it("still lists Markdown files directly in system/ in a project not moved yet, titled by their first heading", async () => {
    const root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
    await mkdir(join(root, "system/docs"), { recursive: true });
    await mkdir(join(root, "system/notes.md"), { recursive: true });
    await writeFile(join(root, "system/RULES.md"), "# Design system rules\n\nText.\n");
    await writeFile(join(root, "system/WRITING.md"), "Intro line\n\n## Writing style\n");
    await writeFile(join(root, "system/ACCESS.md"), "No heading here.\n");
    await writeFile(join(root, "system/docs/Button.md"), "# Button\n");
    await writeFile(join(root, "system/theme.css"), "");

    expect(await listGuides(root)).toEqual([
      { slug: "RULES", file: "system/RULES.md", title: "Design system rules" },
      { slug: "ACCESS", file: "system/ACCESS.md", title: "ACCESS" },
      { slug: "WRITING", file: "system/WRITING.md", title: "Writing style" },
    ]);
  });

  it("returns nothing when system/ is missing", async () => {
    expect(await listGuides(MISSING)).toEqual([]);
  });
});

describe("systemMenu", () => {
  async function rootWithFoundations(menu?: string): Promise<string> {
    const root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
    await mkdir(join(root, "system/foundations"), { recursive: true });
    await writeFile(join(root, "system/foundations/a.vue"), "");
    await writeFile(join(root, "system/foundations/b.vue"), "");
    if (menu !== undefined) await writeFile(join(root, "system/foundations/menu.json"), menu);
    return root;
  }

  it("lists the system's foundation pages alphabetically", async () => {
    const menu = await systemMenu(await rootWithFoundations());
    expect(menu.foundations.map((page) => page.slug)).toEqual(["a", "b"]);
  });

  it("follows the order in menu.json", async () => {
    const menu = await systemMenu(await rootWithFoundations(JSON.stringify(["b", "a"])));
    expect(menu.foundations.map((page) => page.slug)).toEqual(["b", "a"]);
  });

  it("ignores a menu.json that is not a list", async () => {
    const menu = await systemMenu(await rootWithFoundations(JSON.stringify({ a: 1 })));
    expect(menu.foundations.map((page) => page.slug)).toEqual(["a", "b"]);
  });

  it("shows no foundations for an empty studio", async () => {
    expect(await systemMenu(MISSING)).toEqual({ foundations: [], guides: [], components: [] });
  });
});

describe("readComponentsMenu", () => {
  it("reads system/docs/menu.json, or system/components-menu.json in a project not moved yet", async () => {
    const menu = { groups: [{ label: "Actions", items: ["Button"] }] };
    const moved = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
    await mkdir(join(moved, "system/docs"), { recursive: true });
    await writeFile(join(moved, "system/docs/menu.json"), JSON.stringify(menu));
    const earlier = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
    await mkdir(join(earlier, "system"), { recursive: true });
    await writeFile(join(earlier, "system/components-menu.json"), JSON.stringify(menu));

    expect(await readComponentsMenu(moved)).toEqual(menu);
    expect(await readComponentsMenu(earlier)).toEqual(menu);
    expect(await readComponentsMenu(MISSING)).toBeUndefined();
  });
});
