import type { Component } from "vue";

const docs = import.meta.glob<string>("../../system/docs/*.md", { query: "?raw", import: "default" });
// Guides are in system/guides/; a project not moved yet keeps them directly in system/.
const guides = import.meta.glob<string>(["../../system/guides/*.md", "../../system/*.md"], { query: "?raw", import: "default" });
const foundations = import.meta.glob<Component>("../../system/foundations/*.vue", { import: "default" });
const foundationTexts = import.meta.glob<string>("../../system/foundations/*.md", { query: "?raw", import: "default" });
const examples = import.meta.glob<Component>("../../system/docs/*.examples.vue", { import: "default" });
const exampleSources = import.meta.glob<string>("../../system/docs/*.examples.vue", { query: "?raw", import: "default" });
const components = import.meta.glob("../../system/components/**/*.vue");

export function findGuideLoader(slug: string): (() => Promise<string>) | undefined {
  return guides[`../../system/guides/${slug}.md`] ?? guides[`../../system/${slug}.md`];
}

export function findFoundationLoader(slug: string): (() => Promise<Component>) | undefined {
  return foundations[`../../system/foundations/${slug}.vue`];
}

export function findFoundationTextLoader(slug: string): (() => Promise<string>) | undefined {
  return foundationTexts[`../../system/foundations/${slug}.md`];
}

export function findDocLoader(name: string): (() => Promise<string>) | undefined {
  return docs[`../../system/docs/${name}.md`];
}

export function findExamplesLoader(name: string): (() => Promise<Component>) | undefined {
  return examples[`../../system/docs/${name}.examples.vue`];
}

export function findExamplesSourceLoader(name: string): (() => Promise<string>) | undefined {
  return exampleSources[`../../system/docs/${name}.examples.vue`];
}

export function findComponentPath(name: string): string | undefined {
  return Object.keys(components).find((path) => path.endsWith(`/${name}.vue`))?.replace("../../", "");
}

// system/theme/tokens.json and its modes (tokens.<mode>.json) as text, parsed by useSystemTokens; empty without tokens.
export const systemTokenFiles = import.meta.glob<string>("../../system/theme/tokens*.json", { eager: true, query: "?raw", import: "default" });
