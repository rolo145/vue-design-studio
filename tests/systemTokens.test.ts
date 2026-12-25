import { describe, expect, it } from "vitest";
import { modesChanging, tokenSetFromFiles } from "../shared/tokens";

const WHITE = { colorSpace: "srgb", components: [1, 1, 1], hex: "#ffffff" };
const BLACK = { colorSpace: "srgb", components: [0, 0, 0], hex: "#000000" };

describe("tokenSetFromFiles", () => {
  it("reads the base and its modes from the file names", () => {
    const { set, error } = tokenSetFromFiles({
      "../../system/theme/tokens.json": JSON.stringify({ $extensions: { "vue-design-studio": { modes: { dark: ".dark" } } }, ui: { $type: "color", bg: { $value: WHITE } } }),
      "../../system/theme/tokens.dark.json": JSON.stringify({ ui: { bg: { $value: BLACK } } }),
    });
    expect(error).toBeNull();
    expect(set!.tokens.map((token) => token.cssVar)).toEqual(["--ui-bg"]);
    expect(set!.modes.map((mode) => mode.name)).toEqual(["dark"]);
  });

  it("has no set without tokens.json", () => {
    expect(tokenSetFromFiles({})).toEqual({ set: null, error: null });
  });

  it("reports invalid tokens with the token path", () => {
    const { set, error } = tokenSetFromFiles({ "../../system/theme/tokens.json": JSON.stringify({ ui: { a: { $value: 1 } } }) });
    expect(set).toBeNull();
    expect(error).toContain("ui.a");
  });

  it("reports broken JSON with the file name instead of failing", () => {
    const { set, error } = tokenSetFromFiles({ "../../system/theme/tokens.json": "{" });
    expect(set).toBeNull();
    expect(error).toContain("system/theme/tokens.json");
  });
});

describe("modesChanging", () => {
  it("lists only the modes that change one of the tokens", () => {
    const { set } = tokenSetFromFiles({
      "../../system/theme/tokens.json": JSON.stringify({ $extensions: { "vue-design-studio": { modes: { dark: ".dark" } } }, ui: { $type: "color", bg: { $value: WHITE }, radius: { $type: "dimension", $value: { value: 4, unit: "px" } } } }),
      "../../system/theme/tokens.dark.json": JSON.stringify({ ui: { bg: { $value: BLACK } } }),
    });
    const bg = set!.tokens.filter((token) => token.path === "ui.bg");
    const radius = set!.tokens.filter((token) => token.path === "ui.radius");
    expect(modesChanging(set!, bg).map((mode) => mode.name)).toEqual(["dark"]);
    expect(modesChanging(set!, radius)).toEqual([]);
  });
});
