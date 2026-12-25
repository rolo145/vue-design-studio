import { encodePath } from "./paths";

function toPascalCase(tag: string): string {
  return tag.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
}

export function findUsedComponents(source: string, available: string[]): string[] {
  const used = new Set([...source.matchAll(/<([A-Za-z][\w-]*)/g)].map((match) => toPascalCase(match[1] as string)));
  return available.filter((name) => used.has(name));
}

export function isLocalOrigin(origin: string): boolean {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

export function buildHandoffText(a: {
  path: string;
  filePath: string;
  components: string[];
  rulesPath: string;
  origin: string;
  basedOn?: string;
}): string {
  return [
    `Design: ${a.path}`,
    `File: ${a.filePath}`,
    `Components: ${a.components.length > 0 ? a.components.join(", ") : "none"}`,
    `Rules: ${a.rulesPath}`,
    ...(a.basedOn ? [`Based on: ${a.basedOn}`] : []),
    `Preview: ${a.origin}/preview/${encodePath(a.path)}`,
  ].join("\n");
}
