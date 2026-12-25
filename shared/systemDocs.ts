// A component in the menu. `group` is its first folder under system/components/ ("" directly in it);
// `internal` comes from `internal: true` in its doc's frontmatter.
// `tags` mark a component in the menu and on its page ("Beta", "Deprecated", …), from system/docs/menu.json.
export type SystemEntry = { name: string; hasDoc: boolean; group: string; internal: boolean; tags?: string[] };
export type ComponentDoc = { title: string; description: string; internal: boolean; body: string };

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n+/;

function readField(frontmatter: string, field: string): string {
  const line = frontmatter.split(/\r?\n/).find((entry) => entry.startsWith(`${field}:`));
  return line ? line.slice(field.length + 1).trim() : "";
}

export function parseComponentDoc(text: string, name: string): ComponentDoc {
  const match = FRONTMATTER.exec(text);
  if (!match) {
    return { title: name, description: "", internal: false, body: text };
  }
  const frontmatter = match[1] as string;
  return {
    title: readField(frontmatter, "title") || name,
    description: readField(frontmatter, "description"),
    internal: readField(frontmatter, "internal") === "true",
    body: text.slice(match[0].length),
  };
}
