import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { searchIndex } from "../server/utils/search";

async function put(root: string, path: string, text = "") {
  await mkdir(join(root, path, ".."), { recursive: true });
  await writeFile(join(root, path), text);
}

describe("searchIndex", () => {
  it("joins pages, designs and the design system", async () => {
    const root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
    await put(root, "designs/home/01/dashboard.vue");
    await put(root, "system/RULES.md", "# Rules\n");
    await put(root, "system/foundations/colors.vue");
    await put(root, "system/components/Button.vue");
    await put(root, "system/docs/Button.md", "---\ntitle: Button\ndescription: Triggers an action.\n---\n");

    const ids = (await searchIndex(root)).map((item) => item.id);
    expect(ids).toEqual([
      "page:home",
      "page:designs",
      "page:system",
      "design:home",
      "round:home/01",
      "screen:home/01/dashboard",
      "foundation:colors",
      "guide:RULES",
      "component:Button",
    ]);
    expect((await searchIndex(root)).find((item) => item.id === "component:Button")?.description).toBe("Triggers an action.");
  });

  it("has only the pages in an empty studio", async () => {
    const root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
    expect((await searchIndex(root)).map((item) => item.id)).toEqual([
      "page:home",
      "page:designs",
      "page:system",
    ]);
  });
});
