import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseComponentDoc } from "../../shared/systemDocs";
import { PAGE_ITEMS, designItems, systemItems, type DocSummary, type SearchItem } from "../../shared/search";
import { scanDesigns } from "./designs";
import { systemMenu } from "./system";

export async function searchIndex(root: string): Promise<SearchItem[]> {
  const [designs, menu] = await Promise.all([scanDesigns(root), systemMenu(root)]);

  const docs: Record<string, DocSummary> = {};
  await Promise.all(menu.components.filter((entry) => entry.hasDoc).map(async (entry) => {
    const text = await readFile(join(root, "system/docs", `${entry.name}.md`), "utf8").catch(() => "");
    const { title, description } = parseComponentDoc(text, entry.name);
    docs[entry.name] = { title, description };
  }));

  return [...PAGE_ITEMS, ...designItems(designs), ...systemItems(menu, docs)];
}
