import { describe, expect, it } from "vitest";
import { designFiles, designGroups, designOf } from "../shared/designFiles";
import type { DesignNode, DesignRound } from "../shared/designTree";

const round: DesignRound = { name: "01", title: "Round 1", description: "", invalid: false, screens: ["01/a"], sources: {}, modified: {} };

function node(path: string, extra: Partial<DesignNode> = {}): DesignNode {
  return {
    name: path.split("/").at(-1) ?? path,
    path,
    isCanvas: false,
    rounds: [],
    notes: [],
    children: [],
    screens: 0,
    updatedAt: 0,
    ...extra,
  };
}

describe("designFiles", () => {
  it("lists the design's notes as docs and each folder with rounds as a canvas", () => {
    const design = node("settings", {
      notes: ["brief"],
      children: [
        node("settings/team", { isCanvas: true, rounds: [round], notes: ["ideas"] }),
        node("settings/empty"),
        node("settings/more", { children: [node("settings/more/roles", { isCanvas: true, rounds: [round] })] }),
      ],
    });

    const files = designFiles(design);

    expect(files.docs).toEqual([{ name: "brief", path: "settings" }]);
    expect(files.canvases.map((canvas) => [canvas.name, canvas.node.path])).toEqual([
      ["team", "settings/team"],
      ["more/roles", "settings/more/roles"],
    ]);
  });

  it("names the design's own canvas after the design and lists it first", () => {
    const design = node("home", { isCanvas: true, rounds: [round], children: [node("home/start", { isCanvas: true, rounds: [round] })] });

    expect(designFiles(design).canvases.map((canvas) => canvas.name)).toEqual(["home", "start"]);
  });
});

describe("designOf", () => {
  it("finds the top-level design that holds a path", () => {
    const tree = [node("home"), node("settings")];

    expect(designOf(tree, "settings/team/roles")?.path).toBe("settings");
    expect(designOf(tree, "home")?.path).toBe("home");
    expect(designOf(tree, "")).toBeNull();
    expect(designOf(tree, "missing/x")).toBeNull();
  });
});

describe("designGroups", () => {
  it("makes each top-level folder a group of its canvases and keeps top-level canvases on their own", () => {
    const tree = [
      node("home", { isCanvas: true, rounds: [round] }),
      node("brand", { children: [node("brand/logo", { isCanvas: true, rounds: [round] })] }),
      node("app", { isCanvas: true, rounds: [round], children: [node("app/start", { isCanvas: true, rounds: [round] })] }),
    ];

    const { canvases, groups } = designGroups(tree);

    expect(canvases.map((canvas) => canvas.node.path)).toEqual(["home"]);
    expect(groups.map((group) => [group.node.path, group.files.canvases.map((canvas) => canvas.name)])).toEqual([
      ["brand", ["logo"]],
      ["app", ["app", "start"]],
    ]);
  });
});
