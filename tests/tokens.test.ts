import { describe, expect, it } from "vitest";
import { type ResolvedToken, TOKENS_CSS_HEADER, TokenValidationError, cssDeclarations, resolveTokenSet, resolveTokenTree, tokensToCss } from "../shared/tokens";

function C(hex: string, alpha?: number) {
  const components = [1, 3, 5].map((start) => Number((parseInt(hex.slice(start, start + 2), 16) / 255).toFixed(4)));
  return { colorSpace: "srgb", components, hex, ...(alpha === undefined ? {} : { alpha }) };
}

function byPath(tokens: ResolvedToken[], path: string): ResolvedToken {
  const token = tokens.find((candidate) => candidate.path === path);
  if (!token) {
    throw new Error(`No token ${path}`);
  }
  return token;
}

function errorsOf(tree: unknown) {
  try {
    resolveTokenTree(tree);
  } catch (error) {
    if (error instanceof TokenValidationError) {
      return error.errors;
    }
    throw error;
  }
  throw new Error("Expected a TokenValidationError");
}

const BASE = {
  base: { $type: "color", n: { 900: { $value: C("#171717") } } },
  ui: { $type: "color", text: { $root: { $value: "{base.n.900}", $description: "Body" } } },
};

describe("resolveTokenTree", () => {
  it("resolves an alias and keeps it", () => {
    const tokens = resolveTokenTree(BASE);
    const text = byPath(tokens, "ui.text.$root");
    expect(text.cssVar).toBe("--ui-text");
    expect(text.alias).toBe("{base.n.900}");
    expect((text.value as { hex: string }).hex).toBe("#171717");
    expect(text.type).toBe("color");
    expect(text.description).toBe("Body");
    expect(byPath(tokens, "base.n.900").cssVar).toBeNull();
  });

  it("inherits $type from a group", () => {
    expect(byPath(resolveTokenTree(BASE), "base.n.900").type).toBe("color");
  });

  it("takes $type from the alias target", () => {
    const tree = { base: { n: { 1: { $type: "color", $value: C("#000000") } } }, ui: { primary: { $value: "{base.n.1}" } } };
    expect(byPath(resolveTokenTree(tree), "ui.primary").type).toBe("color");
  });

  it("names the variable of a nested token by its path", () => {
    const tree = { base: BASE.base, ui: { $type: "color", text: { muted: { $value: "{base.n.900}" } } } };
    expect(byPath(resolveTokenTree(tree), "ui.text.muted").cssVar).toBe("--ui-text-muted");
  });

  it("resolves an alias to a group with $root", () => {
    const tree = { ...BASE, other: { $type: "color", x: { $value: "{ui.text}" } } };
    expect((byPath(resolveTokenTree(tree), "other.x").value as { hex: string }).hex).toBe("#171717");
  });

  it("reports an alias to a group without $root", () => {
    const tree = { ...BASE, other: { x: { $value: "{base.n}" } } };
    expect(errorsOf(tree)).toContainEqual({ path: "other.x", message: expect.stringMatching(/points to a group/) });
  });

  it("reports a missing alias target", () => {
    const tree = { ...BASE, ui: { $type: "color", primary: { $value: "{base.nope}" } } };
    expect(errorsOf(tree)).toContainEqual({ path: "ui.primary", message: expect.stringMatching(/missing.*base\.nope/) });
  });

  it("reports a cycle with its chain", () => {
    const tree = { ui: { $type: "color", a: { $value: "{ui.b}" }, b: { $value: "{ui.a}" } } };
    expect(errorsOf(tree).map((error) => error.message).join("\n")).toContain("ui.a → ui.b → ui.a");
  });

  it("reports an unknown $type", () => {
    const tree = { ui: { primary: { $type: "colour", $value: C("#000000") } } };
    expect(errorsOf(tree)).toContainEqual({ path: "ui.primary", message: expect.stringMatching(/colour/) });
  });

  it("reports a dimension with an unknown unit", () => {
    const tree = { ui: { radius: { $type: "dimension", $value: { value: 1, unit: "em" } } } };
    expect(errorsOf(tree)).toContainEqual({ path: "ui.radius", message: expect.stringMatching(/dimension/) });
  });

  it("reports a color written as a string", () => {
    const tree = { ui: { primary: { $type: "color", $value: "#fff" } } };
    expect(errorsOf(tree)).toContainEqual({ path: "ui.primary", message: expect.stringMatching(/color/) });
  });

  it("reports a token without a type", () => {
    const tree = { ui: { primary: { $value: 4 } } };
    expect(errorsOf(tree)).toContainEqual({ path: "ui.primary", message: expect.stringMatching(/no \$type/) });
  });

  it("rejects invalid names", () => {
    for (const name of ["$foo", "a.b", "a{b"]) {
      const tree = { ui: { $type: "number", [name]: { $value: 1 } } };
      expect(errorsOf(tree)).toContainEqual({ path: "ui", message: expect.stringContaining(name) });
    }
  });

  it("ignores unknown $ properties on a token", () => {
    const tree = { ui: { size: { $type: "number", $value: 1, $deprecated: true, $extensions: { tool: { x: 1 } } } } };
    expect(byPath(resolveTokenTree(tree), "ui.size").value).toBe(1);
  });

  it("collects all errors at once", () => {
    const tree = { ui: { a: { $value: 1 }, b: { $type: "colour", $value: 1 } } };
    expect(errorsOf(tree)).toHaveLength(2);
  });

  it("resolves aliases inside composites", () => {
    const tree = {
      base: { font: { sans: { $type: "fontFamily", $value: ["Inter", "sans-serif"] } } },
      ui: { heading: { $type: "typography", $value: {
        fontFamily: "{base.font.sans}",
        fontSize: { value: 1.5, unit: "rem" },
        fontWeight: 600,
        letterSpacing: { value: 0, unit: "px" },
        lineHeight: 1.2,
      } } },
    };
    const heading = byPath(resolveTokenTree(tree), "ui.heading").value as { fontFamily: string[] };
    expect(heading.fontFamily).toEqual(["Inter", "sans-serif"]);
  });

  it("puts every error in the message, prefixed by the file", () => {
    try {
      resolveTokenTree({ ui: { a: { $value: 1 } } }, "system/theme/tokens.json");
    } catch (error) {
      expect((error as Error).message).toMatch(/^system\/theme\/tokens\.json[\s\S]*ui\.a: /);
      return;
    }
    throw new Error("Expected an error");
  });
});

const MODES = { "vue-design-studio": { modes: { dark: ".dark" } } };

function setErrors(base: unknown, modes: Record<string, unknown>) {
  try {
    resolveTokenSet(base, modes);
  } catch (error) {
    if (error instanceof TokenValidationError) {
      return error.errors;
    }
    throw error;
  }
  throw new Error("Expected a TokenValidationError");
}

describe("resolveTokenSet", () => {
  const base = {
    $extensions: MODES,
    base: { $type: "color", n: { 50: { $value: C("#fafafa") }, 900: { $value: C("#171717") } } },
    ui: { $type: "color", text: { $root: { $value: "{base.n.900}" } }, bg: { inverted: { $value: "{ui.text}" } } },
  };
  const dark = { ui: { text: { $root: { $value: "{base.n.50}" } } } };

  it("merges a mode over the base", () => {
    const set = resolveTokenSet(base, { dark });
    expect(set.modes).toHaveLength(1);
    expect(set.modes[0]!.name).toBe("dark");
    expect(set.modes[0]!.selector).toBe(".dark");
    expect((byPath(set.modes[0]!.tokens, "ui.text.$root").value as { hex: string }).hex).toBe("#fafafa");
    expect((byPath(set.tokens, "ui.text.$root").value as { hex: string }).hex).toBe("#171717");
  });

  it("re-emits base tokens that alias an overridden token", () => {
    expect(tokensToCss(resolveTokenSet(base, { dark }))).toContain(".dark {\n  --ui-text: #fafafa;\n  --ui-bg-inverted: #fafafa;\n}");
  });

  it("reports a mode that overrides a primitive", () => {
    expect(setErrors(base, { dark: { base: { n: { 900: { $value: C("#000000") } } } } }))
      .toContainEqual({ path: "base.n.900", message: expect.stringMatching(/primitive/) });
  });

  it("reports a mode that adds a token missing from the base", () => {
    expect(setErrors(base, { dark: { ui: { extra: { $value: "{base.n.50}" } } } }))
      .toContainEqual({ path: "ui.extra", message: expect.stringMatching(/not in the base/) });
  });

  it("reports a mode file without a selector", () => {
    expect(setErrors(base, { dark, sepia: dark }))
      .toContainEqual({ path: "sepia", message: expect.stringMatching(/selector/) });
  });

  it("reports a selector without a mode file", () => {
    expect(setErrors(base, {})).toContainEqual({ path: "dark", message: expect.stringMatching(/tokens\.dark\.json/) });
  });
});

describe("tokensToCss", () => {
  it("prints the base and the differing declarations of each mode", () => {
    const base = { $extensions: MODES, ui: { $type: "color", text: { $root: { $value: C("#171717") } }, bg: { $value: C("#ffffff") } } };
    const dark = { ui: { text: { $root: { $value: C("#fafafa") } } } };
    expect(tokensToCss(resolveTokenSet(base, { dark }))).toBe([
      TOKENS_CSS_HEADER,
      ":root {",
      "  --ui-text: #171717;",
      "  --ui-bg: #ffffff;",
      "}",
      "",
      ".dark {",
      "  --ui-text: #fafafa;",
      "}",
      "",
    ].join("\n"));
  });

  it("leaves out a mode block when the mode declares nothing", () => {
    const base = { $extensions: MODES, ui: { $type: "color", bg: { $value: C("#ffffff") } } };
    expect(tokensToCss(resolveTokenSet(base, { dark: {} }))).not.toContain(".dark");
  });

  it("does not print primitives", () => {
    const base = { base: { $type: "color", n: { 1: { $value: C("#000000") } } }, ui: { $type: "color", a: { $value: "{base.n.1}" } } };
    expect(tokensToCss(resolveTokenSet(base, {}))).not.toContain("--base");
  });
});

describe("cssDeclarations", () => {
  const token = (type: string, value: unknown, path = "ui.x"): ResolvedToken =>
    ({ path, cssVar: `--${path.replace(/\./g, "-")}`, type, value, alias: null, description: null });

  it("prints a dimension", () => {
    expect(cssDeclarations(token("dimension", { value: 0.25, unit: "rem" }))).toEqual([["--ui-x", "0.25rem"]]);
  });

  it("prints a color with alpha as rgb", () => {
    expect(cssDeclarations(token("color", C("#171717", 0.5)))).toEqual([["--ui-x", "rgb(23 23 23 / 0.5)"]]);
  });

  it("prints a color without hex from its components", () => {
    expect(cssDeclarations(token("color", { colorSpace: "srgb", components: [1, 0, 0] }))).toEqual([["--ui-x", "rgb(255 0 0)"]]);
  });

  it("prints oklch with its own function", () => {
    expect(cssDeclarations(token("color", { colorSpace: "oklch", components: [0.7, 0.1, 250] }))).toEqual([["--ui-x", "oklch(0.7 0.1 250)"]]);
  });

  it("prints other color spaces with color()", () => {
    expect(cssDeclarations(token("color", { colorSpace: "display-p3", components: [1, 0, 0], alpha: 0.5 })))
      .toEqual([["--ui-x", "color(display-p3 1 0 0 / 0.5)"]]);
  });

  it("quotes font names with spaces", () => {
    expect(cssDeclarations(token("fontFamily", ["Inter", "Source Code Pro", "sans-serif"])))
      .toEqual([["--ui-x", "\"Inter\", \"Source Code Pro\", sans-serif"]]);
  });

  it("prints a shadow", () => {
    const px = (value: number) => ({ value, unit: "px" });
    expect(cssDeclarations(token("shadow", [
      { color: C("#000000", 0.1), offsetX: px(0), offsetY: px(1), blur: px(2), spread: px(0) },
      { color: C("#000000"), offsetX: px(0), offsetY: px(0), blur: px(1), spread: px(0), inset: true },
    ]))).toEqual([["--ui-x", "0px 1px 2px 0px rgb(0 0 0 / 0.1), inset 0px 0px 1px 0px #000000"]]);
  });

  it("prints a border", () => {
    expect(cssDeclarations(token("border", { color: C("#e5e5e5"), width: { value: 1, unit: "px" }, style: "solid" })))
      .toEqual([["--ui-x", "1px solid #e5e5e5"]]);
  });

  it("prints typography as one variable per part", () => {
    expect(cssDeclarations(token("typography", { fontFamily: ["Inter"], fontSize: { value: 1.5, unit: "rem" }, fontWeight: 600, lineHeight: 1.2 }, "ui.heading")))
      .toEqual([
        ["--ui-heading-font-family", "\"Inter\""],
        ["--ui-heading-font-size", "1.5rem"],
        ["--ui-heading-font-weight", "600"],
        ["--ui-heading-line-height", "1.2"],
      ]);
  });

  it("prints nothing for a primitive", () => {
    expect(cssDeclarations({ ...token("number", 1), cssVar: null })).toEqual([]);
  });
});

describe("review fixes", () => {
  it("takes the alias target's type over the group's", () => {
    const tree = {
      base: { radius: { md: { $type: "dimension", $value: { value: 0.25, unit: "rem" } } } },
      ui: { $type: "color", radius: { $value: "{base.radius.md}" } },
    };
    expect(byPath(resolveTokenTree(tree), "ui.radius").type).toBe("dimension");
  });

  it("rejects a malformed hex", () => {
    const tree = { ui: { primary: { $type: "color", $value: { colorSpace: "srgb", components: [0, 0, 0], hex: "#00000" } } } };
    expect(errorsOf(tree)).toContainEqual({ path: "ui.primary", message: expect.stringMatching(/color/) });
  });

  it("rejects an unknown color space", () => {
    const tree = { ui: { primary: { $type: "color", $value: { colorSpace: "bogus", components: [0, 0, 0] } } } };
    expect(errorsOf(tree)).toContainEqual({ path: "ui.primary", message: expect.stringMatching(/color/) });
  });

  it("rejects srgb components outside 0–1", () => {
    const tree = { ui: { primary: { $type: "color", $value: { colorSpace: "srgb", components: [3, 0, 0] } } } };
    expect(errorsOf(tree)).toContainEqual({ path: "ui.primary", message: expect.stringMatching(/color/) });
  });

  it("rejects alpha outside 0–1", () => {
    const tree = { ui: { primary: { $type: "color", $value: { colorSpace: "srgb", components: [0, 0, 0], alpha: 7 } } } };
    expect(errorsOf(tree)).toContainEqual({ path: "ui.primary", message: expect.stringMatching(/color/) });
  });
});

describe("nested themes", () => {
  it("prints every token a mode declares, even one equal to the base", () => {
    const base = { $extensions: { "vue-design-studio": { modes: { mclaren: "[data-team=\"mclaren\"]" } } }, ui: { $type: "color", primary: { $value: C("#ff8000") } } };
    const css = tokensToCss(resolveTokenSet(base, { mclaren: { ui: { primary: { $value: C("#ff8000") } } } }));
    expect(css).toContain("[data-team=\"mclaren\"] {\n  --ui-primary: #ff8000;\n}");
  });

  it("uses the base selector from $extensions", () => {
    const base = { $extensions: { "vue-design-studio": { selector: ":root, .dark" } }, ui: { $type: "color", bg: { $value: C("#000000") } } };
    expect(tokensToCss(resolveTokenSet(base, {}))).toContain(":root, .dark {\n  --ui-bg: #000000;\n}");
  });

  it("still reads the settings under the studio's earlier name", () => {
    const base = { $extensions: { "design-vue": { selector: ":root, .dark" } }, ui: { $type: "color", bg: { $value: C("#000000") } } };
    expect(tokensToCss(resolveTokenSet(base, {}))).toContain(":root, .dark {\n  --ui-bg: #000000;\n}");
  });

  it("quotes every font name that is not a generic family", () => {
    const token: ResolvedToken = { path: "ui.font", cssVar: "--ui-font", type: "fontFamily", value: ["Inter", "system-ui", "-apple-system", "sans-serif"], alias: null, description: null };
    expect(cssDeclarations(token)).toEqual([["--ui-font", "\"Inter\", system-ui, -apple-system, sans-serif"]]);
  });
});
