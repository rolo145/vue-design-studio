import { findNode, type DesignNode } from "../../shared/designTree";

const LAST_KEY = "studio-last-canvas";
// Set once the studio decided where to open in this tab, so Home afterwards shows Recent.
const OPENED_KEY = "studio-opened";

function canvasPaths(nodes: DesignNode[]): string[] {
  return nodes.flatMap((node) => [...(node.isCanvas ? [node.path] : []), ...canvasPaths(node.children)]);
}

// The canvas the designer worked on last, kept across visits, and the one decision to reopen it.
export function useLastCanvas() {
  const last = useLocalStorage<string | null>(LAST_KEY, null);

  // Opening a canvas also counts as the studio having opened: Home shows Recent from then on.
  function remember(path: string) {
    last.value = path;
    try {
      sessionStorage.setItem(OPENED_KEY, "1");
    } catch {
      // Storage is blocked; the studio still opens, only without going back to the last canvas.
    }
  }

  // Where to go when the studio starts on the home page, or null to stay; asks only once per tab.
  function reopen(tree: DesignNode[]): string | null {
    let opened = false;
    try {
      opened = sessionStorage.getItem(OPENED_KEY) === "1";
      sessionStorage.setItem(OPENED_KEY, "1");
    } catch {
      opened = true;
    }
    const path = canvasToReopen(last.value, canvasPaths(tree), opened);
    return path && findNode(tree, path) ? path : null;
  }

  return { last, remember, reopen };
}
