import { describe, expect, it } from "vitest";
import type { DesignNode, DesignRound } from "../shared/designTree";
import { designHref, designItems, recentCanvases, systemItems } from "../shared/search";
import { listFoundations } from "../shared/systemMenu";

function round(name: string | null, screens: string[], title = name ? `Round ${Number.parseInt(name, 10)}` : "Screens", description = ""): DesignRound {
  return { name, title, description, invalid: false, screens, sources: {}, modified: {} };
}

function node(path: string, rest: Partial<DesignNode> = {}): DesignNode {
  const rounds = rest.rounds ?? [];
  return {
    name: path.split("/").at(-1)!,
    path,
    isCanvas: rounds.length > 0,
    rounds,
    notes: [],
    children: [],
    screens: 0,
    updatedAt: 0,
    ...rest,
  };
}

describe("designHref", () => {
  it("encodes each segment and adds the query", () => {
    expect(designHref("settings/my auth", { frame: "01/a b" })).toBe("/designs/settings/my%20auth?frame=01%2Fa+b");
    expect(designHref("home")).toBe("/designs/home");
  });
});

describe("designItems", () => {
  it("lists folders, canvases, rounds, screens and notes, opening each in its place", () => {
    const tree = [node("settings", {
      children: [node("settings/auth", {
        rounds: [round("01", ["01/login", "01/reset"], "Round 1", "First try"), round("02-dark", ["02-dark/login"], "Dark")],
        notes: ["brief"],
        updatedAt: 5,
      })],
    })];

    expect(designItems(tree).map((item) => [item.label, item.suffix, item.description, item.to])).toEqual([
      ["settings", "folder", "", "/designs/settings"],
      ["settings/auth", "canvas", "", "/designs/settings/auth"],
      ["Round 1", "settings/auth", "First try", "/designs/settings/auth?frame=01%2Flogin"],
      ["Round 2 · Dark", "settings/auth", "", "/designs/settings/auth?frame=02-dark%2Flogin"],
      ["login", "settings/auth · Round 1", "", "/designs/settings/auth?frame=01%2Flogin"],
      ["reset", "settings/auth · Round 1", "", "/designs/settings/auth?frame=01%2Freset"],
      ["login", "settings/auth · Round 2 · Dark", "", "/designs/settings/auth?frame=02-dark%2Flogin"],
      ["brief", "settings/auth · note", "", "/designs/settings/auth?note=brief"],
    ]);
  });

  it("treats the screens of a flat canvas as the canvas itself, without a round", () => {
    const items = designItems([node("sample", { rounds: [round(null, ["p"])] })]);
    expect(items.map((item) => [item.id, item.suffix])).toEqual([
      ["design:sample", "canvas"],
      ["screen:sample/p", "sample"],
    ]);
  });

  it("is empty for an empty studio", () => {
    expect(designItems([])).toEqual([]);
  });
});

describe("systemItems", () => {
  it("lists foundations, guides and components with their doc title and description", () => {
    const items = systemItems({
      foundations: listFoundations(["colors.vue", "radius.vue"]),
      guides: [{ slug: "RULES", file: "system/RULES.md", title: "Design system rules" }],
      components: [
        { name: "Button", hasDoc: true, group: "", internal: false },
        { name: "TableRow", hasDoc: true, group: "data", internal: true },
        { name: "Field", hasDoc: false, group: "forms", internal: false },
      ],
    }, {
      Button: { title: "Button", description: "Triggers an action." },
      TableRow: { title: "Table row", description: "One row of Table." },
    });

    expect(items.map((item) => [item.label, item.suffix, item.description, item.to])).toEqual([
      ["Colors", "foundation", "", "/system/foundations/colors"],
      ["Radius", "foundation", "", "/system/foundations/radius"],
      ["Design system rules", "system/RULES.md", "", "/system/guides/RULES"],
      ["Button", "component", "Triggers an action.", "/system/Button"],
      ["TableRow", "Table row · internal part", "One row of Table.", "/system/TableRow"],
      ["Field", "component", "", "/system/Field"],
    ]);
  });
});

describe("recentCanvases", () => {
  it("returns the latest canvases, not folders or screens", () => {
    const items = designItems([
      node("old", { rounds: [round(null, ["a"])], updatedAt: 1 }),
      node("new", { rounds: [round(null, ["b"])], updatedAt: 9 }),
      node("folder", { updatedAt: 20 }),
    ]);
    expect(recentCanvases(items, 5).map((item) => item.label)).toEqual(["new", "old"]);
    expect(recentCanvases(items, 1).map((item) => item.label)).toEqual(["new"]);
  });
});
