import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { findUsedComponents } from "../../shared/handoff";
import { roundLabel, type DesignNode } from "../../shared/designTree";
import type { RecentCanvas, RecentDesign, SystemOverview } from "../../shared/overview";
import { scanDesigns } from "./designs";
import { listSystem } from "./system";

export async function listRecentDesigns(root: string): Promise<RecentDesign[]> {
  const nodes = await scanDesigns(root);
  return nodes
    .map((node) => ({ name: node.name, screens: node.screens, updatedAt: node.updatedAt }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function screenFiles(root: string, node: DesignNode): string[] {
  return [
    ...node.rounds.flatMap((round) => round.screens.map((id) => join(root, "designs", node.path, `${id}.vue`))),
    ...node.children.flatMap((child) => screenFiles(root, child)),
  ];
}

export async function systemOverview(root: string): Promise<SystemOverview> {
  const entries = await listSystem(root);
  const names = entries.map((entry) => entry.name);
  const designs = await scanDesigns(root);

  const usage = await Promise.all(designs.map(async (design) => {
    const sources = await Promise.all(screenFiles(root, design).map((file) => readFile(file, "utf8").catch(() => "")));
    return {
      folder: design.name,
      screens: sources.filter((source) => findUsedComponents(source, names).length > 0).length,
    };
  }));

  return {
    components: entries.length,
    documented: entries.filter((entry) => entry.hasDoc).length,
    usedIn: usage.filter((entry) => entry.screens > 0),
  };
}

function canvases(nodes: DesignNode[]): DesignNode[] {
  return nodes.flatMap((node) => [...(node.isCanvas ? [node] : []), ...canvases(node.children)]);
}

export async function listRecentCanvases(root: string): Promise<RecentCanvas[]> {
  return canvases(await scanDesigns(root))
    .map((node) => {
      const latest = node.rounds.at(-1);
      return {
        path: node.path,
        round: latest && latest.name !== null ? roundLabel(latest) : "",
        updatedAt: node.updatedAt,
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
