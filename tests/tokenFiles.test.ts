import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { generateTokensCss, isTokenSource, readTokenSources, writeTokensCss } from "../shared/tokenFiles";
import { TOKENS_CSS_HEADER } from "../shared/tokens";

const BLACK = { colorSpace: "srgb", components: [0, 0, 0], hex: "#000000" };
const WHITE = { colorSpace: "srgb", components: [1, 1, 1], hex: "#ffffff" };

async function rootWith(files: Record<string, unknown>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "vue-design-studio-tokens-"));
  await mkdir(join(root, "system/theme"), { recursive: true });
  await Promise.all(Object.entries(files).map(([file, content]) =>
    writeFile(join(root, "system/theme", file), typeof content === "string" ? content : JSON.stringify(content))));
  return root;
}

describe("readTokenSources", () => {
  it("returns null without tokens.json", async () => {
    expect(readTokenSources(await rootWith({}))).toBeNull();
  });

  it("reads mode files by name", async () => {
    const root = await rootWith({ "tokens.json": { ui: {} }, "tokens.dark.json": { ui: { a: 1 } } });
    expect(Object.keys(readTokenSources(root)!.modes)).toEqual(["dark"]);
  });
});

describe("writeTokensCss", () => {
  it("writes nothing without tokens.json", async () => {
    const root = await rootWith({});
    expect(writeTokensCss(root)).toEqual({ written: false, errors: [] });
    expect(existsSync(join(root, "system/theme/tokens.css"))).toBeFalsy();
  });

  it("writes tokens.css starting with the header", async () => {
    const root = await rootWith({ "tokens.json": { ui: { $type: "color", primary: { $value: BLACK } } } });
    expect(writeTokensCss(root)).toEqual({ written: true, errors: [] });
    const css = await readFile(join(root, "system/theme/tokens.css"), "utf8");
    expect(css.startsWith(TOKENS_CSS_HEADER)).toBeTruthy();
    expect(css).toContain("--ui-primary: #000000;");
  });

  it("keeps the last good tokens.css on broken JSON", async () => {
    const root = await rootWith({ "tokens.json": { ui: { $type: "color", primary: { $value: BLACK } } } });
    writeTokensCss(root);
    const good = await readFile(join(root, "system/theme/tokens.css"), "utf8");
    await writeFile(join(root, "system/theme/tokens.json"), "{");
    const result = writeTokensCss(root);
    expect(result.written).toBeFalsy();
    expect(result.errors[0]!.path).toBe("system/theme/tokens.json");
    expect(await readFile(join(root, "system/theme/tokens.css"), "utf8")).toBe(good);
  });

  it("keeps the last good tokens.css on invalid tokens", async () => {
    const root = await rootWith({ "tokens.json": { ui: { $type: "color", primary: { $value: BLACK } } } });
    writeTokensCss(root);
    await writeFile(join(root, "system/theme/tokens.json"), JSON.stringify({ ui: { $type: "color", primary: { $value: "{nope}" } } }));
    expect(writeTokensCss(root).errors[0]!.path).toBe("ui.primary");
    expect(await readFile(join(root, "system/theme/tokens.css"), "utf8")).toContain("#000000");
  });

  it("writes mode blocks", async () => {
    const root = await rootWith({
      "tokens.json": { $extensions: { "vue-design-studio": { modes: { dark: ".dark" } } }, ui: { $type: "color", bg: { $value: WHITE } } },
      "tokens.dark.json": { ui: { bg: { $value: BLACK } } },
    });
    expect(generateTokensCss(root)).toContain(".dark {\n  --ui-bg: #000000;\n}");
  });
});

describe("isTokenSource", () => {
  it("knows the token files", () => {
    expect(isTokenSource("/root", "/root/system/theme/tokens.json")).toBeTruthy();
    expect(isTokenSource("/root", "/root/system/theme/tokens.dark.json")).toBeTruthy();
    expect(isTokenSource("/root", "/root/system/theme/tokens.css")).toBeFalsy();
    expect(isTokenSource("/root", "/root/designs/tokens.json")).toBeFalsy();
  });
});

describe("the design system", () => {
  it.skipIf(!readTokenSources(process.cwd()))("has tokens.css up to date with tokens*.json (run npm run tokens)", () => {
    expect(readFileSync("system/theme/tokens.css", "utf8")).toBe(generateTokensCss(process.cwd()));
  });
});
