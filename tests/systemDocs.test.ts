import { describe, expect, it } from "vitest";
import { parseComponentDoc } from "../shared/systemDocs";

describe("parseComponentDoc", () => {
  it("reads the title, description and body", () => {
    expect(parseComponentDoc("---\ntitle: Card\ndescription: Number summary: short\n---\n\n## When to use\n\nAlways.\n", "StatCard"))
      .toEqual({ title: "Card", description: "Number summary: short", internal: false, body: "## When to use\n\nAlways.\n" });
  });

  it("falls back to the component name without frontmatter", () => {
    expect(parseComponentDoc("Plain text\n", "StatCard"))
      .toEqual({ title: "StatCard", description: "", internal: false, body: "Plain text\n" });
  });

  it("marks a part with internal: true", () => {
    expect(parseComponentDoc("---\ntitle: Row\ninternal: true\n---\n", "TableRow").internal).toBeTruthy();
    expect(parseComponentDoc("---\ntitle: Row\ninternal: yes\n---\n", "TableRow").internal).toBeFalsy();
  });
});
