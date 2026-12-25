import { roundLabel, type DesignNode } from "./designTree";
import type { SystemMenu } from "./systemMenu";

// Posted from a preview iframe to the studio window when Ctrl+K is pressed inside it.
export const SEARCH_MESSAGE = "studio:search";

export type SearchGroup = "Pages" | "Designs" | "Design system";

// One thing Ctrl+K can open. `to` is a path with an optional query, ready for the router.
export type SearchItem = {
  id: string;
  group: SearchGroup;
  label: string;
  suffix: string;
  description: string;
  icon: string;
  to: string;
  updatedAt: number;
};

// Title and description from a component's doc, by component name.
export type DocSummary = { title: string; description: string };

export const PAGE_ITEMS: SearchItem[] = [
  { id: "page:home", group: "Pages", label: "Home", suffix: "", description: "", icon: "i-lucide-house", to: "/", updatedAt: 0 },
  { id: "page:designs", group: "Pages", label: "Designs", suffix: "", description: "", icon: "i-lucide-layers", to: "/designs", updatedAt: 0 },
  { id: "page:system", group: "Pages", label: "Design system", suffix: "", description: "", icon: "i-lucide-swatch-book", to: "/system", updatedAt: 0 },
];

export function designHref(path: string, query: Record<string, string> = {}): string {
  const base = `/designs/${path.split("/").map(encodeURIComponent).join("/")}`;
  const search = new URLSearchParams(query).toString();
  return search ? `${base}?${search}` : base;
}

function lastSegment(id: string): string {
  return id.split("/").at(-1) ?? id;
}

function nodeItems(node: DesignNode): SearchItem[] {
  const own: SearchItem = {
    id: `design:${node.path}`,
    group: "Designs",
    label: node.path,
    suffix: node.isCanvas ? "canvas" : "folder",
    description: "",
    icon: node.isCanvas ? "i-lucide-layout-dashboard" : "i-lucide-folder",
    to: designHref(node.path),
    updatedAt: node.updatedAt,
  };

  // Rounds with a number; the unnumbered "Screens" round of a flat canvas is the canvas itself.
  const rounds = node.rounds.filter((round) => round.name !== null).map((round): SearchItem => ({
    id: `round:${node.path}/${round.name}`,
    group: "Designs",
    label: roundLabel(round),
    suffix: node.path,
    description: round.description,
    icon: "i-lucide-history",
    to: designHref(node.path, round.screens[0] ? { frame: round.screens[0] } : {}),
    updatedAt: node.updatedAt,
  }));

  const screens = node.rounds.flatMap((round) => round.screens.map((screen): SearchItem => ({
    id: `screen:${node.path}/${screen}`,
    group: "Designs",
    label: lastSegment(screen),
    suffix: round.name === null ? node.path : `${node.path} · ${roundLabel(round)}`,
    description: "",
    icon: "i-lucide-monitor",
    to: designHref(node.path, { frame: screen }),
    updatedAt: node.updatedAt,
  })));

  const notes = node.notes.map((note): SearchItem => ({
    id: `note:${node.path}/${note}`,
    group: "Designs",
    label: note,
    suffix: `${node.path} · note`,
    description: "",
    icon: "i-lucide-sticky-note",
    to: designHref(node.path, { note }),
    updatedAt: node.updatedAt,
  }));

  return [own, ...rounds, ...screens, ...notes, ...node.children.flatMap(nodeItems)];
}

export function designItems(nodes: DesignNode[]): SearchItem[] {
  return nodes.flatMap(nodeItems);
}

export function systemItems(menu: SystemMenu, docs: Record<string, DocSummary>): SearchItem[] {
  const foundations = menu.foundations.map((page): SearchItem => ({
    id: `foundation:${page.slug}`,
    group: "Design system",
    label: page.label,
    suffix: "foundation",
    description: "",
    icon: "i-lucide-palette",
    to: `/system/foundations/${encodeURIComponent(page.slug)}`,
    updatedAt: 0,
  }));
  const guides = menu.guides.map((guide): SearchItem => ({
    id: `guide:${guide.slug}`,
    group: "Design system",
    label: guide.title,
    suffix: guide.file,
    description: "",
    icon: "i-lucide-book-open",
    to: `/system/guides/${encodeURIComponent(guide.slug)}`,
    updatedAt: 0,
  }));
  const components = menu.components.map((entry): SearchItem => {
    const doc = docs[entry.name];
    const title = doc?.title && doc.title !== entry.name ? doc.title : "";
    return {
      id: `component:${entry.name}`,
      group: "Design system",
      label: entry.name,
      suffix: [title, entry.internal ? "internal part" : "component"].filter(Boolean).join(" · "),
      description: doc?.description ?? "",
      icon: entry.internal ? "i-lucide-puzzle" : "i-lucide-component",
      to: `/system/${encodeURIComponent(entry.name)}`,
      updatedAt: 0,
    };
  });
  return [...foundations, ...guides, ...components];
}

// What the palette shows before anything is typed: the latest canvases, then the sections.
export function recentCanvases(items: SearchItem[], limit = 5): SearchItem[] {
  return items
    .filter((item) => item.id.startsWith("design:") && item.suffix === "canvas")
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, limit);
}
