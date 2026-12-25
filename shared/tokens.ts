// Design tokens in the W3C Design Tokens Community Group format (DTCG 2025.10): system/theme/tokens.json.
// Pure functions: parse and validate a token tree, resolve aliases, print the CSS variables.
// Node runs this file straight from scripts/tokens.mjs, so it uses only TypeScript that can be erased.

export const TOKEN_TYPES: readonly string[] = [
  "color", "dimension", "fontFamily", "fontWeight", "duration", "cubicBezier", "number",
  "strokeStyle", "border", "transition", "shadow", "gradient", "typography",
];

// Properties a group may carry besides its children.
const GROUP_PROPERTIES = new Set(["$type", "$description", "$extensions", "$deprecated", "$extends", "$schema"]);
const ROOT = "$root";
// The top-level group of primitives: alias targets only, never written to CSS.
const PRIMITIVES = "base";

export interface TokenError { path: string; message: string }

export class TokenValidationError extends Error {
  errors: TokenError[];

  constructor(errors: TokenError[], file?: string) {
    const heading = file ? `${file}: invalid design tokens` : "Invalid design tokens";
    super([heading, ...errors.map((error) => `  ${error.path}: ${error.message}`)].join("\n"));
    this.name = "TokenValidationError";
    this.errors = errors;
  }
}

export interface ResolvedToken {
  path: string;
  cssVar: string | null;
  type: string;
  value: unknown;
  alias: string | null;
  description: string | null;
}

interface RawToken {
  path: string;
  value: unknown;
  // Its own $type, and the nearest group's: an alias takes its target's type before the group's (DTCG 2025.10).
  type: string | null;
  groupType: string | null;
  description: string | null;
}

const ALIAS = /^\{([^{}]+)\}$/;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function join(path: string, name: string): string {
  return path ? `${path}.${name}` : name;
}

export function cssVarFor(path: string): string | null {
  const segments = path.split(".");
  if (segments[0] === PRIMITIVES) {
    return null;
  }
  return `--${segments.filter((segment) => segment !== ROOT).join("-")}`;
}

function collect(node: Record<string, unknown>, path: string, inherited: string | null,
  tokens: Map<string, RawToken>, groups: Set<string>, errors: TokenError[]): void {
  const type = typeof node.$type === "string" ? node.$type : inherited;
  if (path) {
    groups.add(path);
  }
  for (const [name, child] of Object.entries(node)) {
    if (GROUP_PROPERTIES.has(name)) {
      continue;
    }
    if ((name.startsWith("$") && name !== ROOT) || /[.{}]/.test(name)) {
      errors.push({ path: path || "(root)", message: `"${name}" is not a valid token or group name` });
      continue;
    }
    const childPath = join(path, name);
    if (!isObject(child)) {
      errors.push({ path: childPath, message: "is neither a token (no $value) nor a group" });
      continue;
    }
    if ("$value" in child) {
      tokens.set(childPath, {
        path: childPath,
        value: child.$value,
        type: typeof child.$type === "string" ? child.$type : null,
        groupType: type,
        description: typeof child.$description === "string" ? child.$description : null,
      });
    } else {
      collect(child, childPath, type, tokens, groups, errors);
    }
  }
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isMeasure(value: unknown, units: string[]): boolean {
  return isObject(value) && isNumber(value.value) && typeof value.unit === "string" && units.includes(value.unit);
}

// The color spaces of DTCG 2025.10, and those whose components run from 0 to 1.
const COLOR_SPACES = ["srgb", "srgb-linear", "hsl", "hwb", "lab", "lch", "oklab", "oklch", "display-p3", "a98-rgb",
  "prophoto-rgb", "rec2020", "xyz-d65", "xyz-d50"];
const UNIT_SPACES = ["srgb", "srgb-linear", "display-p3", "a98-rgb", "prophoto-rgb", "rec2020"];

const SHAPES: Record<string, (value: unknown) => boolean> = {
  color: (value) => isObject(value) && typeof value.colorSpace === "string" && COLOR_SPACES.includes(value.colorSpace) &&
    Array.isArray(value.components) && value.components.length === 3 &&
    value.components.every((component) => component === "none" ||
      (isNumber(component) && (!UNIT_SPACES.includes(String(value.colorSpace)) || (component >= 0 && component <= 1)))) &&
      (value.alpha === undefined || (isNumber(value.alpha) && value.alpha >= 0 && value.alpha <= 1)) &&
      (value.hex === undefined || (typeof value.hex === "string" && /^#[0-9a-fA-F]{6}$/.test(value.hex))),
  dimension: (value) => isMeasure(value, ["px", "rem"]),
  duration: (value) => isMeasure(value, ["ms", "s"]),
  fontFamily: (value) => typeof value === "string" || (Array.isArray(value) && value.length > 0 && value.every((name) => typeof name === "string")),
  fontWeight: (value) => (isNumber(value) && value >= 1 && value <= 1000) || typeof value === "string",
  number: isNumber,
  cubicBezier: (value) => Array.isArray(value) && value.length === 4 && value.every(isNumber),
  strokeStyle: (value) => typeof value === "string" || (isObject(value) && Array.isArray(value.dashArray) && typeof value.lineCap === "string"),
  border: (value) => isObject(value) && SHAPES.color!(value.color) && SHAPES.dimension!(value.width) && SHAPES.strokeStyle!(value.style),
  transition: (value) => isObject(value) && SHAPES.duration!(value.duration) && SHAPES.duration!(value.delay) && SHAPES.cubicBezier!(value.timingFunction),
  shadow: (value) => [value].flat().length > 0 && [value].flat().every((layer) => isObject(layer) && SHAPES.color!(layer.color) &&
    ["offsetX", "offsetY", "blur", "spread"].every((key) => SHAPES.dimension!(layer[key])) &&
    (layer.inset === undefined || typeof layer.inset === "boolean")),
  gradient: (value) => Array.isArray(value) && value.length > 0 && value.every((stop) => isObject(stop) && SHAPES.color!(stop.color) && isNumber(stop.position)),
  typography: (value) => isObject(value) &&
    (value.fontFamily === undefined || SHAPES.fontFamily!(value.fontFamily)) &&
    (value.fontSize === undefined || SHAPES.dimension!(value.fontSize)) &&
    (value.fontWeight === undefined || SHAPES.fontWeight!(value.fontWeight)) &&
    (value.letterSpacing === undefined || SHAPES.dimension!(value.letterSpacing)) &&
    (value.lineHeight === undefined || isNumber(value.lineHeight)),
};

interface Resolution { value: unknown; type: string | null }

// Parses a token tree and resolves every alias. Throws TokenValidationError with all errors found.
export function resolveTokenTree(tree: unknown, file?: string): ResolvedToken[] {
  const errors: TokenError[] = [];
  if (!isObject(tree)) {
    throw new TokenValidationError([{ path: "(root)", message: "is not a JSON object" }], file);
  }
  const tokens = new Map<string, RawToken>();
  const groups = new Set<string>();
  collect(tree, "", null, tokens, groups, errors);

  const done = new Map<string, Resolution | null>();

  // Finds the token an alias points to; a group stands for its $root token.
  const target = (from: string, reference: string): string | null => {
    if (tokens.has(reference)) {
      return reference;
    }
    if (tokens.has(join(reference, ROOT))) {
      return join(reference, ROOT);
    }
    errors.push({ path: from, message: groups.has(reference) ?
      `{${reference}} points to a group, not a token` :
      `alias to a missing token {${reference}}` });
    return null;
  };

  // Replaces aliases inside a value (also inside composites). Undefined when an alias cannot be resolved.
  const expand = (from: string, value: unknown, stack: string[]): Resolution | undefined => {
    if (typeof value === "string") {
      const match = ALIAS.exec(value);
      if (!match) {
        return { value, type: null };
      }
      const path = target(from, match[1]!);
      if (!path) {
        return undefined;
      }
      if (stack.includes(path)) {
        errors.push({ path: from, message: `alias cycle ${[...stack.slice(stack.indexOf(path)), path].join(" → ")}` });
        return undefined;
      }
      const resolved = resolve(path, stack);
      return resolved ?? undefined;
    }
    if (Array.isArray(value)) {
      const items: unknown[] = [];
      for (const item of value) {
        const resolved = expand(from, item, stack);
        if (!resolved) {
          return undefined;
        }
        items.push(resolved.value);
      }
      return { value: items, type: null };
    }
    if (isObject(value)) {
      const entries: [string, unknown][] = [];
      for (const [key, item] of Object.entries(value)) {
        const resolved = expand(from, item, stack);
        if (!resolved) {
          return undefined;
        }
        entries.push([key, resolved.value]);
      }
      return { value: Object.fromEntries(entries), type: null };
    }
    return { value, type: null };
  };

  // Null when the token is invalid; the error is reported once, on the token that has it.
  const resolve = (path: string, stack: string[] = []): Resolution | null => {
    if (done.has(path)) {
      return done.get(path)!;
    }
    const raw = tokens.get(path)!;
    const expanded = expand(path, raw.value, [...stack, path]);
    let result: Resolution | null = null;
    if (expanded) {
      const isAlias = typeof raw.value === "string" && ALIAS.test(raw.value);
      const type = raw.type ?? (isAlias ? expanded.type : null) ?? raw.groupType ?? expanded.type;
      if (!type) {
        errors.push({ path, message: "has no $type (not on the token, its groups or its alias target)" });
      } else if (!TOKEN_TYPES.includes(type)) {
        errors.push({ path, message: `unknown $type "${type}"` });
      } else if (!SHAPES[type]!(expanded.value)) {
        errors.push({ path, message: `$value is not a valid ${type}` });
      } else {
        result = { value: expanded.value, type };
      }
    }
    // A token inside a cycle is reported by the cycle; do not cache it as valid half-way.
    if (!stack.length || result) {
      done.set(path, result);
    }
    return result;
  };

  const resolved: ResolvedToken[] = [];
  for (const raw of tokens.values()) {
    const result = resolve(raw.path);
    if (result) {
      resolved.push({
        path: raw.path,
        cssVar: cssVarFor(raw.path),
        type: result.type!,
        value: result.value,
        alias: typeof raw.value === "string" && ALIAS.test(raw.value) ? raw.value : null,
        description: raw.description,
      });
    }
  }
  if (errors.length) {
    throw new TokenValidationError(dedupe(errors), file);
  }
  return resolved;
}

function dedupe(errors: TokenError[]): TokenError[] {
  const seen = new Set<string>();
  return errors.filter((error) => {
    const key = `${error.path}\n${error.message}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

// Modes: system/theme/tokens.<mode>.json overrides semantic tokens; tokens.json names each mode's CSS selector.

export const TOKENS_CSS_HEADER = "/* Generated from system/theme/tokens*.json by npm run tokens. Do not edit. */";

// overrides: the paths the mode's file declares. Its CSS block always sets them, so a mode applied inside another
// (a team inside a team, .dark inside .light) never inherits a value from the outer one.
export interface TokenMode { name: string; selector: string; tokens: ResolvedToken[]; overrides: string[] }
// selector: where the base goes, ":root" unless tokens.json names another in $extensions["vue-design-studio"].selector.
export interface TokenSet { selector: string; tokens: ResolvedToken[]; modes: TokenMode[] }

// The studio's own settings in tokens.json. "design-vue" is the studio's earlier name: files written then still work.
function studioExtension(base: unknown): Record<string, unknown> {
  const extensions = isObject(base) && isObject(base.$extensions) ? base.$extensions : {};
  const extension = extensions["vue-design-studio"] ?? extensions["design-vue"];
  return isObject(extension) ? extension : {};
}

function modeSelectors(base: unknown): Record<string, string> {
  const modes = isObject(studioExtension(base).modes) ? studioExtension(base).modes as Record<string, unknown> : {};
  return Object.fromEntries(Object.entries(modes).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

function tokenPaths(tree: unknown): Set<string> {
  const tokens = new Map<string, RawToken>();
  if (isObject(tree)) {
    collect(tree, "", null, tokens, new Set(), []);
  }
  return new Set(tokens.keys());
}

// The override's tokens replace the base's whole token; groups merge.
function merge(base: Record<string, unknown>, override: Record<string, unknown>): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = merged[key];
    merged[key] = isObject(value) && !("$value" in value) && isObject(current) && !("$value" in current) ?
      merge(current, value) :
      value;
  }
  return merged;
}

function collectErrors(run: () => void, errors: TokenError[]): void {
  try {
    run();
  } catch (error) {
    if (!(error instanceof TokenValidationError)) {
      throw error;
    }
    errors.push(...error.errors);
  }
}

// Resolves tokens.json and its modes (keyed by mode name). Throws TokenValidationError with all errors found.
export function resolveTokenSet(base: unknown, modes: Record<string, unknown>): TokenSet {
  const errors: TokenError[] = [];
  const selectors = modeSelectors(base);
  let tokens: ResolvedToken[] = [];
  collectErrors(() => {
    tokens = resolveTokenTree(base);
  }, errors);

  for (const name of Object.keys(selectors)) {
    if (!(name in modes)) {
      errors.push({ path: name, message: `mode has a selector in tokens.json but no file system/theme/tokens.${name}.json` });
    }
  }
  const basePaths = tokenPaths(base);
  const resolvedModes: TokenMode[] = [];
  for (const [name, override] of Object.entries(modes)) {
    const selector = selectors[name];
    if (!selector) {
      errors.push({ path: name, message: `system/theme/tokens.${name}.json has no selector in tokens.json $extensions["vue-design-studio"].modes` });
      continue;
    }
    if (!isObject(override)) {
      errors.push({ path: name, message: `system/theme/tokens.${name}.json is not a JSON object` });
      continue;
    }
    let valid = true;
    for (const path of tokenPaths(override)) {
      if (path.split(".")[0] === PRIMITIVES) {
        errors.push({ path, message: `mode ${name} may not override a primitive (${PRIMITIVES}.*)` });
        valid = false;
      } else if (!basePaths.has(path)) {
        errors.push({ path, message: `mode ${name} overrides a token that is not in the base tokens.json` });
        valid = false;
      }
    }
    if (valid && isObject(base)) {
      collectErrors(() => {
        resolvedModes.push({ name, selector, tokens: resolveTokenTree(merge(base, override)), overrides: [...tokenPaths(override)] });
      }, errors);
    }
  }
  if (errors.length) {
    throw new TokenValidationError(dedupe(errors));
  }
  const order = Object.keys(selectors);
  resolvedModes.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  const selector = studioExtension(base).selector;
  return { selector: typeof selector === "string" && selector.trim() ? selector : ":root", tokens, modes: resolvedModes };
}

// CSS output: resolved literal values, never var() chains.

const COLOR_FUNCTIONS = new Set(["oklch", "oklab", "hsl", "hwb", "lab", "lch"]);

function num(value: unknown): string {
  return value === "none" ? "none" : String(value);
}

function colorCss(color: Record<string, unknown>): string {
  const components = color.components as (number | "none")[];
  const alpha = color.alpha === undefined || color.alpha === 1 ? "" : ` / ${num(color.alpha)}`;
  if (color.colorSpace === "srgb") {
    if (typeof color.hex === "string" && !alpha) {
      return color.hex;
    }
    return `rgb(${components.map((component) => component === "none" ? "none" : String(Math.round(component * 255))).join(" ")}${alpha})`;
  }
  const space = String(color.colorSpace);
  const values = components.map(num).join(" ");
  return COLOR_FUNCTIONS.has(space) ? `${space}(${values}${alpha})` : `color(${space} ${values}${alpha})`;
}

function measureCss(measure: Record<string, unknown>): string {
  return `${num(measure.value)}${String(measure.unit)}`;
}

const GENERIC_FONTS = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif",
  "ui-sans-serif", "ui-monospace", "ui-rounded", "math", "emoji", "fangsong", "-apple-system", "BlinkMacSystemFont"]);

function fontFamilyCss(value: unknown): string {
  return [value].flat().map((name) => GENERIC_FONTS.has(String(name)) ? String(name) : `"${String(name)}"`).join(", ");
}

function strokeStyleCss(value: unknown): string {
  return typeof value === "string" ? value : "dashed";
}

function cubicBezierCss(value: unknown): string {
  return `cubic-bezier(${(value as number[]).join(", ")})`;
}

function valueCss(type: string, value: unknown): string {
  const object = value as Record<string, unknown>;
  switch (type) {
    case "color": return colorCss(object);
    case "dimension":
    case "duration": return measureCss(object);
    case "fontFamily": return fontFamilyCss(value);
    case "cubicBezier": return cubicBezierCss(value);
    case "strokeStyle": return strokeStyleCss(value);
    case "border": return `${measureCss(object.width as Record<string, unknown>)} ${strokeStyleCss(object.style)} ${colorCss(object.color as Record<string, unknown>)}`;
    case "transition": return `${measureCss(object.duration as Record<string, unknown>)} ${cubicBezierCss(object.timingFunction)} ${measureCss(object.delay as Record<string, unknown>)}`;
    case "shadow": return [value].flat().map((layer) => {
      const { inset, color, offsetX, offsetY, blur, spread } = layer as Record<string, Record<string, unknown>>;
      return `${inset ? "inset " : ""}${[offsetX, offsetY, blur, spread].map((part) => measureCss(part!)).join(" ")} ${colorCss(color!)}`;
    }).join(", ");
    case "gradient": return `linear-gradient(${(value as Record<string, unknown>[])
      .map((stop) => `${colorCss(stop.color as Record<string, unknown>)} ${Number(stop.position) * 100}%`).join(", ")})`;
    default: return String(value);
  }
}

const TYPOGRAPHY_PARTS: [string, string, string][] = [
  ["fontFamily", "font-family", "fontFamily"],
  ["fontSize", "font-size", "dimension"],
  ["fontWeight", "font-weight", "fontWeight"],
  ["lineHeight", "line-height", "number"],
  ["letterSpacing", "letter-spacing", "dimension"],
];

// The CSS variables of one token: none for a primitive, one per part for typography, one otherwise.
export function cssDeclarations(token: ResolvedToken): [string, string][] {
  if (!token.cssVar) {
    return [];
  }
  if (token.type === "typography") {
    const value = token.value as Record<string, unknown>;
    return TYPOGRAPHY_PARTS
      .filter(([key]) => value[key] !== undefined)
      .map(([key, suffix, type]) => [`${token.cssVar}-${suffix}`, valueCss(type, value[key])]);
  }
  return [[token.cssVar, valueCss(token.type, token.value)]];
}

// One readable CSS value for a token, primitives included: what the foundation pages show.
export function tokenValueCss(token: ResolvedToken): string {
  if (token.type === "typography") {
    const value = token.value as Record<string, unknown>;
    return TYPOGRAPHY_PARTS.filter(([key]) => value[key] !== undefined).map(([key, , type]) => valueCss(type, value[key])).join(" · ");
  }
  return valueCss(token.type, token.value);
}

function block(selector: string, declarations: [string, string][]): string {
  return `${selector} {\n${declarations.map(([name, value]) => `  ${name}: ${value};\n`).join("")}}\n`;
}

// The generated system/theme/tokens.css: the base, then each mode with what its file declares and what differs from the
// base because of it (a base alias to an overridden token).
export function tokensToCss(set: TokenSet): string {
  const base = set.tokens.flatMap(cssDeclarations);
  const baseValues = new Map(base);
  const blocks = [block(set.selector, base)];
  for (const mode of set.modes) {
    const overridden = new Set(mode.overrides);
    const changed = mode.tokens
      .flatMap((token) => cssDeclarations(token).map((declaration) => ({ declaration, declared: overridden.has(token.path) })))
      .filter(({ declaration: [name, value], declared }) => declared || baseValues.get(name) !== value)
      .map(({ declaration }) => declaration);
    if (changed.length) {
      blocks.push(block(mode.selector, changed));
    }
  }
  return `${TOKENS_CSS_HEADER}\n${blocks.join("\n")}`;
}

// The token set from file texts keyed by path (import.meta.glob of system/theme/tokens*.json as raw text, so a half-typed
// file is an error here, not a failed import): tokens.json is the base, tokens.<mode>.json a mode.
// No set without tokens.json; broken JSON or invalid tokens give the error text instead.
export function tokenSetFromFiles(files: Record<string, string>): { set: TokenSet | null; error: string | null } {
  let base: unknown;
  const modes: Record<string, unknown> = {};
  for (const [path, content] of Object.entries(files)) {
    const file = path.split("/").pop() ?? "";
    const mode = /^tokens\.([^.]+)\.json$/.exec(file);
    if (file !== "tokens.json" && !mode) {
      continue;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch (error) {
      return { set: null, error: `system/theme/${file} is not valid JSON: ${(error as Error).message}` };
    }
    if (mode) {
      modes[mode[1]!] = parsed;
    } else {
      base = parsed;
    }
  }
  if (base === undefined) {
    return { set: null, error: null };
  }
  try {
    return { set: resolveTokenSet(base, modes), error: null };
  } catch (error) {
    if (error instanceof TokenValidationError) {
      return { set: null, error: error.message };
    }
    throw error;
  }
}

// The modes that change at least one of these tokens (declare it, or resolve it to another value): the columns a
// foundation page shows next to them.
export function modesChanging(set: TokenSet, tokens: ResolvedToken[]): TokenMode[] {
  const paths = new Set(tokens.map((token) => token.path));
  const baseValues = new Map(set.tokens.map((token) => [token.path, tokenValueCss(token)]));
  return set.modes.filter((mode) => mode.overrides.some((path) => paths.has(path)) ||
    mode.tokens.some((token) => paths.has(token.path) && baseValues.get(token.path) !== tokenValueCss(token)));
}
