import { readdir, readFile } from "node:fs/promises";
import { basename, join, sep } from "node:path";
import { parseComponentDoc, type SystemEntry } from "../../shared/systemDocs";
import { GUIDE_FOLDERS, guideTitle, listFoundations, OTHER_GROUP, sortGuides, type Guide, type SystemMenu } from "../../shared/systemMenu";

// The Components menu by purpose (system/docs/menu.json; system/components-menu.json in projects not moved yet): its
// groups in order, and tags per component. Without it, components are grouped by their folder.
export type ComponentsMenuConfig = { groups: { label: string; items: string[] }[]; tags?: Record<string, string[]> };

export async function readComponentsMenu(root: string): Promise<ComponentsMenuConfig | undefined> {
  return readFile(join(root, "system/docs/menu.json"), "utf8")
    .catch(() => readFile(join(root, "system/components-menu.json"), "utf8"))
    .then((text) => JSON.parse(text) as ComponentsMenuConfig)
    .then((value) => Array.isArray(value?.groups) ? value : undefined)
    .catch(() => undefined);
}

export async function listSystem(root: string): Promise<SystemEntry[]> {
  const components = (await readdir(join(root, "system/components"), { recursive: true }).catch(() => []))
    .filter((file) => file.endsWith(".vue"));
  const docs = (await readdir(join(root, "system/docs")).catch(() => []))
    .filter((file) => file.endsWith(".md"));

  const internal = new Set<string>();
  await Promise.all(docs.map(async (file) => {
    const name = basename(file, ".md");
    const text = await readFile(join(root, "system/docs", file), "utf8").catch(() => "");
    if (parseComponentDoc(text, name).internal) internal.add(name);
  }));

  const groups = new Map<string, string>();
  for (const file of components) {
    const parts = file.split(sep);
    groups.set(basename(file, ".vue"), parts.length > 1 ? parts[0] as string : "");
  }

  const documented = new Set(docs.map((file) => basename(file, ".md")));
  const names = new Set([...documented, ...groups.keys()]);
  const config = await readComponentsMenu(root);
  const configured = new Map(config?.groups.flatMap((group) => group.items.map((item) => [item, group.label] as const)) ?? []);
  return [...names].sort().map((name) => ({
    name,
    hasDoc: documented.has(name),
    // With the menu file, a component it does not list goes to "Other", so it is never missing from the menu.
    group: config ? configured.get(name) ?? OTHER_GROUP : groups.get(name) ?? "",
    internal: internal.has(name),
    ...(config?.tags?.[name]?.length ? { tags: config.tags[name] } : {}),
  }));
}

async function readOrder(file: string): Promise<string[] | undefined> {
  return readFile(file, "utf8")
    .then((text) => JSON.parse(text) as unknown)
    .then((value) => Array.isArray(value) ? value.filter((slug): slug is string => typeof slug === "string") : undefined)
    .catch(() => undefined);
}

// The guides are the Markdown files in system/guides/ (RULES.md, …), in the order of its menu.json. A project not
// moved yet keeps them directly in system/ with system/guides.json.
export async function listGuides(root: string): Promise<Guide[]> {
  const guides: Guide[] = [];
  for (const folder of GUIDE_FOLDERS) {
    const entries = await readdir(join(root, folder), { withFileTypes: true }).catch(() => []);
    guides.push(...await Promise.all(entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md") && !guides.some((guide) => guide.slug === basename(entry.name, ".md")))
      .map(async (entry) => {
        const text = await readFile(join(root, folder, entry.name), "utf8").catch(() => "");
        return { slug: basename(entry.name, ".md"), file: `${folder}/${entry.name}`, title: guideTitle(text, entry.name) };
      })));
  }
  const order = await readOrder(join(root, "system/guides/menu.json")) ?? await readOrder(join(root, "system/guides.json"));
  return sortGuides(guides, order);
}

export async function systemMenu(root: string): Promise<SystemMenu> {
  const foundationFiles = await readdir(join(root, "system/foundations")).catch(() => []);
  const order = await readOrder(join(root, "system/foundations/menu.json"));
  const [guides, components, componentsMenu] = await Promise.all([listGuides(root), listSystem(root), readComponentsMenu(root)]);
  const componentOrder = componentsMenu ?
    { groups: componentsMenu.groups.map((group) => group.label), items: componentsMenu.groups.flatMap((group) => group.items) } :
    undefined;
  return { foundations: listFoundations(foundationFiles, order), guides, components, ...(componentOrder ? { componentOrder } : {}) };
}
