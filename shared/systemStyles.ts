import { existsSync } from "node:fs";
import { join } from "node:path";

// The design system's one stylesheet: previews, component examples and exports load it and nothing else.
const CANDIDATES = ["system/styles.css", "system/styles.scss"];

export function findSystemStylesheet(root: string): string | null {
  const found = CANDIDATES.filter((file) => existsSync(join(root, file)));
  if (found.length > 1) {
    throw new Error(`The design system has two stylesheets, ${found.join(" and ")}. Keep one of them.`);
  }
  return found[0] ?? null;
}

// Read once when the studio starts (the stylesheet alias and the setup plugin):
// adding or removing one of them restarts the studio.
const STARTUP_FILES = [...CANDIDATES, "system/setup.ts"];

export function needsRestart(root: string, path: string): boolean {
  return STARTUP_FILES.some((file) => join(root, file) === path);
}
