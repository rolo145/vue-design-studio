import { readdirSync } from "node:fs";
import { basename } from "node:path";
import { createVueLinter } from "@roland.botka/oxlint-vue-rules/vue";
import { describe, expect, it } from "vitest";
import { vue } from "../oxlint.config";

const linter = createVueLinter(vue);

const SYSTEM_COMPONENTS = readdirSync("system/components", { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".vue"))
  .map((file) => basename(file, ".vue"));

const SCREEN = "designs/sample/feature/01/a-screen.vue";
const HELPER = "designs/sample/feature/_components/Logo.vue";
const COMPONENT = "system/components/Sample.vue";

function screen(template: string, script = ""): string {
  return `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n${template}\n</template>\n`;
}

function designErrors(code: string, filePath = SCREEN): string[] {
  return linter.lintText(code, filePath)
    .filter((message) => message.ruleId === null || message.ruleId.startsWith("design-system/") || message.ruleId.startsWith("vue/no-restricted") || message.ruleId === "vue/no-undef-components" || message.ruleId === "no-restricted-imports")
    .map((message) => `${message.ruleId}: ${message.message}`);
}

describe("design system rules", () => {
  it("accept a screen built from system components, layout HTML and theme classes", () => {
    const code = screen(`  <section class="grid grid-cols-[1fr_20rem] gap-6 p-6 text-highlighted hover:bg-elevated">
    <h1 class="text-2xl font-semibold">Title</h1>
    <p :class="['text-sm', active ? 'text-muted' : 'text-dimmed']">Text</p>
  </section>`, "const active = true;");
    expect(designErrors(code)).toEqual([]);
  });

  // A fresh studio has no system components yet, so this runs once the app has some.
  it.skipIf(SYSTEM_COMPONENTS.length === 0)("accept every system component on a screen", () => {
    const code = screen(`  <div>\n${SYSTEM_COMPONENTS.map((name) => `    <${name} />`).join("\n")}\n  </div>`);
    expect(designErrors(code)).toEqual([]);
  });

  it.each([
    ["a Tailwind palette color", `<p class="text-gray-500" />`, "theme color class"],
    ["a palette color behind a variant", `<p class="hover:bg-red-600" />`, "theme color class"],
    ["black or white", `<p class="bg-white" />`, "theme color class"],
    ["a palette color in :class", `<p :class="{ 'border-zinc-200': true }" />`, "theme color class"],
    ["an arbitrary color", `<p class="bg-[#fafafa]" />`, "Arbitrary values"],
    ["an arbitrary type size", `<p class="text-[13px]" />`, "Arbitrary values"],
    ["an arbitrary spacing", `<p class="p-[7px]" />`, "Arbitrary values"],
    ["an arbitrary property", `<p class="[color:red]" />`, "Arbitrary properties"],
    ["a shadow", `<p class="shadow-md" />`, "no shadows"],
    ["an icon class", `<span class="i-lucide-x" />`, "Glyph"],
    ["inline style", `<p style="color: red" />`, "inline style"],
    ["a style binding", `<p :style="{ color: 'red' }" />`, "inline style"],
    ["a raw button", `<button />`, "Button component"],
    ["a raw input", `<input />`, "Input"],
    ["a raw link", `<a href="/" />`, "Anchor"],
    ["a raw table", `<table />`, "Table component"],
    ["inline SVG on a screen", `<svg />`, "Glyph"],
    ["a Nuxt UI component", `<UButton />`, "Nuxt UI components"],
    ["NuxtLink", `<NuxtLink to="/" />`, "Anchor"],
    ["an unknown component", `<FancyCard />`, "FancyCard"],
  ])("reject %s", (_name, template, expected) => {
    const errors = designErrors(screen(`  <div>${template}</div>`));
    expect(errors.join("\n")).toContain(expected);
  });

  it("reject a <style> block", () => {
    const errors = designErrors(`${screen("  <div />")}\n<style>\np { color: red; }\n</style>\n`);
    expect(errors.join("\n")).toContain("<style> block");
  });

  it("reject importing Nuxt UI or the studio", () => {
    const errors = designErrors(screen("  <div />", `import { UButton } from "#components";`));
    expect(errors.join("\n")).toContain("Designs import only");
  });

  it("ignore eslint-disable comments in designs", () => {
    const code = screen(`  <!-- eslint-disable-next-line vue/no-restricted-html-elements -->\n  <button />`);
    expect(designErrors(code).join("\n")).toContain("Button component");
  });

  it("allow artwork in _components with currentColor and theme tokens only", () => {
    const svg = (fill: string) => `  <svg viewBox="0 0 8 8"><rect fill="${fill}" width="8" height="8" /></svg>`;
    expect(designErrors(screen(svg("currentColor")), HELPER)).toEqual([]);
    expect(designErrors(screen(svg("var(--ui-bg)")), HELPER)).toEqual([]);
    expect(designErrors(screen(svg("#000")), HELPER).join("\n")).toContain("currentColor");
  });

  it("let system components use Nuxt UI but still only theme colors", () => {
    expect(designErrors(screen(`  <UButton class="text-muted" />`), COMPONENT)).toEqual([]);
    expect(designErrors(screen(`  <UButton class="text-gray-500" />`), COMPONENT).join("\n")).toContain("theme color class");
  });
});
