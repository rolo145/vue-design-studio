import type { DesignNode } from "./designTree";

// A top-level folder is one design. The menu shows it as files, without subfolders:
// its markdown notes are docs, and every folder with rounds inside it is a canvas.

export type DesignDoc = { name: string; path: string };
export type DesignCanvas = { name: string; node: DesignNode };
export type DesignFiles = { docs: DesignDoc[]; canvases: DesignCanvas[] };

function collectCanvases(node: DesignNode, design: DesignNode, into: DesignCanvas[]) {
  if (node.isCanvas) {
    const name = node.path === design.path ? design.name : node.path.slice(design.path.length + 1);
    into.push({ name, node });
  }
  for (const child of node.children) {
    collectCanvases(child, design, into);
  }
}

export function designFiles(design: DesignNode): DesignFiles {
  const canvases: DesignCanvas[] = [];
  collectCanvases(design, design, canvases);
  return { docs: design.notes.map((name) => ({ name, path: design.path })), canvases };
}

export function designOf(tree: DesignNode[], path: string): DesignNode | null {
  const top = path.split("/")[0];
  return top ? tree.find((node) => node.path === top) ?? null : null;
}

// The whole list of designs, as the menu and the Designs page show it. A top-level folder is one screen of the
// product (a group) with its canvases, the features designed for it; a canvas alone at the top level stands on its
// own, before the groups.
export type DesignGroup = { node: DesignNode; files: DesignFiles };
export type DesignGroups = { canvases: DesignCanvas[]; groups: DesignGroup[] };

export function designGroups(tree: DesignNode[]): DesignGroups {
  const canvases: DesignCanvas[] = [];
  const groups: DesignGroup[] = [];
  for (const node of tree) {
    if (node.isCanvas && node.children.length === 0) {
      canvases.push({ name: node.name, node });
    } else {
      groups.push({ node, files: designFiles(node) });
    }
  }
  return { canvases, groups };
}
