import type { SystemEntry } from "./systemDocs";

// A Markdown file in system/guides/ (RULES.md, …), shown as its own page. `WRITING.errors.md` is a subpage of
// `WRITING.md`, listed under it in the menu.
export type Guide = { slug: string; file: string; title: string; parent?: string };
// A foundation page: a .vue file in system/foundations/. `colors.status.vue` is a subpage of `colors.vue`,
// listed under it in the menu.
export type FoundationPage = { slug: string; label: string; parent?: string };
// `componentOrder`: the order of the Components menu's groups and items, from system/docs/menu.json.
export type ComponentOrder = { groups: string[]; items: string[] };
export type SystemMenu = { foundations: FoundationPage[]; guides: Guide[]; components: SystemEntry[]; componentOrder?: ComponentOrder };
export type ComponentGroup = { label: string; items: SystemEntry[] };
export type ComponentMenu = { ungrouped: SystemEntry[]; groups: ComponentGroup[] };

// Where guides are: system/guides/ first; system/ itself in projects that keep them there (the earlier layout).
export const GUIDE_FOLDERS = ["system/guides", "system"];

export const INTERNAL_GROUP = "Internal parts";
// Components the menu file does not list.
export const OTHER_GROUP = "Other";

// `text-styles` → "Text styles".
export function foundationLabel(slug: string): string {
  const words = slug.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// A subpage's title names its page too: `colors.status` → "Colors / Status".
export function foundationTitle(slug: string): string {
  return slug.split(".").map(foundationLabel).join(" / ");
}

// The pages `order` lists (system/foundations/menu.json) in its order, then every other page file alphabetically,
// so a new page never goes missing from the menu. Each page's subpages follow it, in the same order.
export function listFoundations(files: string[], order: string[] = []): FoundationPage[] {
  const slugs = files.filter((file) => file.endsWith(".vue")).map((file) => file.slice(0, -".vue".length));
  const sorted = (list: string[]) => [
    ...order.filter((slug) => list.includes(slug)),
    ...list.filter((slug) => !order.includes(slug)).sort((a, b) => a.localeCompare(b)),
  ];
  const pages = sorted(slugs.filter((slug) => !slug.includes(".")));
  return pages.flatMap((page) => [
    { slug: page, label: foundationLabel(page) },
    ...sorted(slugs.filter((slug) => slug.startsWith(`${page}.`) && !slug.slice(page.length + 1).includes(".")))
      .map((slug) => ({ slug, label: foundationLabel(slug.slice(page.length + 1)), parent: page })),
  ]);
}

// The first Markdown heading, or the file name when there is none.
export function guideTitle(text: string, file: string): string {
  const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/m.exec(text);
  return heading?.[1] ?? file.replace(/\.md$/, "");
}

// RULES.md leads, as what the agent reads first; then the pages `order` lists (system/guides/menu.json) in its order,
// then the rest by title. Each page's subpages follow it, in the same order.
export function sortGuides(guides: Guide[], order: string[] = []): Guide[] {
  const rank = (guide: Guide) => {
    const index = order.indexOf(guide.slug);
    return index === -1 ? order.length : index;
  };
  const sorted = (list: Guide[]) => [...list].sort((a, b) =>
    Number(b.slug === "RULES") - Number(a.slug === "RULES") || rank(a) - rank(b) || a.title.localeCompare(b.title));
  const pages = sorted(guides.filter((guide) => !guide.slug.includes(".")));
  return pages.flatMap((page) => [
    page,
    ...sorted(guides.filter((guide) => guide.slug.startsWith(`${page.slug}.`) && !guide.slug.slice(page.slug.length + 1).includes(".")))
      .map((guide) => ({ ...guide, parent: page.slug })),
  ]);
}

// Folders, or the menu file's groups, become groups: in the file's order when there is one, else alphabetically.
// Internal parts go to one group at the end, unless the menu file lists them in a group.
export function groupComponents(components: SystemEntry[], order?: ComponentOrder): ComponentMenu {
  const ungrouped: SystemEntry[] = [];
  const folders = new Map<string, SystemEntry[]>();
  const internal: SystemEntry[] = [];

  // An internal part listed in the menu file sits in its group, next to the component it belongs to.
  const isListed = (entry: SystemEntry) => order?.items.includes(entry.name) ?? false;
  for (const entry of components) {
    if (entry.internal && !isListed(entry)) {
      internal.push(entry);
    } else if (entry.group) {
      folders.set(entry.group, [...folders.get(entry.group) ?? [], entry]);
    } else {
      ungrouped.push(entry);
    }
  }

  const rank = (list: string[] | undefined, value: string) => {
    const index = list?.indexOf(value) ?? -1;
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };
  const groups = [...folders.entries()]
    .sort(([a], [b]) => Number(a === OTHER_GROUP) - Number(b === OTHER_GROUP) || rank(order?.groups, a) - rank(order?.groups, b) || a.localeCompare(b))
    .map(([label, items]) => ({ label, items: order ? [...items].sort((a, b) => rank(order.items, a.name) - rank(order.items, b.name) || a.name.localeCompare(b.name)) : items }));
  return { ungrouped, groups: internal.length ? [...groups, { label: INTERNAL_GROUP, items: internal }] : groups };
}

// The group a component sits in within the menu, or "" when it has none.
export function menuGroupOf(components: SystemEntry[], name: string, order?: ComponentOrder): string {
  const entry = components.find((item) => item.name === name);
  if (!entry) return "";
  return entry.internal && !order?.items.includes(name) ? INTERNAL_GROUP : entry.group;
}

// System content shown in a frame of its own, with only the design system's stylesheet:
// /system-preview/examples/<Component> and /system-preview/foundations/<slug>.
export type SystemPreviewPage = { kind: "examples"; name: string } | { kind: "foundation"; slug: string };

// An opened modal, menu or tooltip must fit inside the frame.
export const SYSTEM_FRAME_MIN_HEIGHT = 480;

export function parseSystemPreviewPath(segments: string[]): SystemPreviewPage | null {
  const [section, name, ...rest] = segments;
  if (!name || rest.length) return null;
  if (section === "examples") return { kind: "examples", name };
  if (section === "foundations") return { kind: "foundation", slug: name };
  return null;
}

// The design system menu: Overview on its own, then these collapsible sections, then Components.
// A foundation page with subpages has `expandable` (its slug); a subpage has `parent`, the slug of its page.
export type NavItem = { label: string; to: string; child?: boolean; parent?: string; expandable?: string };
export type NavSection = { label: "Foundations" | "Rules"; items: NavItem[] };

export function systemNavSections(menu: SystemMenu): NavSection[] {
  return [
    {
      label: "Foundations",
      items: menu.foundations.map((page) => ({
        label: page.label,
        to: `/system/foundations/${encodeURIComponent(page.slug)}`,
        ...(page.parent ? { child: true, parent: page.parent } : {}),
        ...(menu.foundations.some((other) => other.parent === page.slug) ? { expandable: page.slug } : {}),
      })),
    },
    {
      label: "Rules",
      items: menu.guides.map((guide) => ({
        label: guide.title,
        to: `/system/guides/${encodeURIComponent(guide.slug)}`,
        ...(guide.parent ? { child: true, parent: guide.parent } : {}),
        ...(menu.guides.some((other) => other.parent === guide.slug) ? { expandable: guide.slug } : {}),
      })),
    },
  ];
}
