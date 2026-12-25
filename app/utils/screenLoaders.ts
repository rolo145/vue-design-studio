import type { Component } from "vue";
import { parseScreenPath } from "./designPaths";

type ScreenLoader = () => Promise<Component>;

const modules = import.meta.glob<Component>("../../designs/**/*.vue", { import: "default" });

const loaders = new Map<string, ScreenLoader>();
for (const [path, loader] of Object.entries(modules)) {
  const screenPath = parseScreenPath(path);
  if (screenPath) {
    loaders.set(screenPath, loader);
  }
}

export function findScreenLoader(path: string): ScreenLoader | undefined {
  return loaders.get(path);
}
