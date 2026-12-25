// Reads system/theme/tokens.json and its modes (system/theme/tokens.<mode>.json) and writes the generated
// system/theme/tokens.css.
// Used by npm run tokens (scripts/tokens.mjs), the studio while it runs (nuxt.config.ts) and the tests.
// Imports carry the .ts extension because Node runs this file straight from scripts/tokens.mjs.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TokenError, TokenValidationError, resolveTokenSet, tokensToCss } from "./tokens.ts";

const THEME = "system/theme";
const BASE = `${THEME}/tokens.json`;
const OUTPUT = `${THEME}/tokens.css`;
const MODE_FILE = /^tokens\.([^.]+)\.json$/;

function readJson(root: string, file: string): unknown {
  try {
    return JSON.parse(readFileSync(join(root, file), "utf8"));
  } catch (error) {
    throw new TokenValidationError([{ path: file, message: `is not valid JSON: ${(error as Error).message}` }]);
  }
}

// Null when the design system has no tokens.json: tokens are optional.
export function readTokenSources(root: string): { base: unknown; modes: Record<string, unknown> } | null {
  if (!existsSync(join(root, BASE))) {
    return null;
  }
  const modes: Record<string, unknown> = {};
  for (const file of readdirSync(join(root, THEME)).sort()) {
    const match = MODE_FILE.exec(file);
    if (match) {
      modes[match[1]!] = readJson(root, `${THEME}/${file}`);
    }
  }
  return { base: readJson(root, BASE), modes };
}

export function generateTokensCss(root: string): string | null {
  const sources = readTokenSources(root);
  return sources && tokensToCss(resolveTokenSet(sources.base, sources.modes));
}

// Never throws on bad tokens: the errors come back and the last good tokens.css stays.
export function writeTokensCss(root: string): { written: boolean; errors: TokenError[] } {
  let css: string | null;
  try {
    css = generateTokensCss(root);
  } catch (error) {
    if (error instanceof TokenValidationError) {
      return { written: false, errors: error.errors };
    }
    throw error;
  }
  if (css === null) {
    return { written: false, errors: [] };
  }
  const output = join(root, OUTPUT);
  if (!existsSync(output) || readFileSync(output, "utf8") !== css) {
    writeFileSync(output, css);
  }
  return { written: true, errors: [] };
}

export function isTokenSource(root: string, path: string): boolean {
  const file = path.startsWith(join(root, THEME) + "/") ? path.slice(join(root, THEME).length + 1) : "";
  return file === "tokens.json" || MODE_FILE.test(file);
}
