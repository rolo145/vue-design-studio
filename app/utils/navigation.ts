const PAGES_WITHOUT_SUBNAV = new Set(["/", "/designs"]);

export function hasSubnav(path: string): boolean {
  return !PAGES_WITHOUT_SUBNAV.has(path);
}

// The studio opens on the canvas worked on last: once per tab, when it starts on the home page and that canvas
// still exists. Home in the rail still shows Recent after that.
export function canvasToReopen(last: string | null, canvases: string[], alreadyOpened: boolean): string | null {
  return !alreadyOpened && last && canvases.includes(last) ? last : null;
}
