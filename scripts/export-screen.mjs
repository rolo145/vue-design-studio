// Builds one screen as a single HTML file that opens without the studio: from disk, by email, or published.
// The studio runs it from the ⋯ menu of a frame (server/utils/exportScreen.ts), as its own process,
// so the build does not share Nuxt's state with the running studio.
// Usage: node scripts/export-screen.mjs <area>/<feature>/<round>/<screen> <output.html> <work dir>
import { existsSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { buildNuxt, loadNuxt } from "@nuxt/kit";

const [screenArg, outputFile, workArg] = process.argv.slice(2);
const screen = screenArg?.replace(/^\/+|\.vue$/g, "");
if (!screen || !outputFile || !workArg || !existsSync(resolve("designs", `${screen}.vue`))) {
  console.error(`Screen not found: designs/${screen ?? "<area>/<feature>/<round>/<screen>"}.vue`);
  process.exit(1);
}

const root = process.cwd();
const workDir = resolve(workArg);
const outputDir = join(workDir, "output");
await rm(workDir, { recursive: true, force: true });

const hashPath = `/preview/${screen.split("/").map(encodeURIComponent).join("/")}`;

const nuxt = await loadNuxt({
  cwd: root,
  dev: false,
  overrides: {
    _generate: true,
    buildDir: join(workDir, ".nuxt"),
    devtools: { enabled: false },
    // A file has no server behind it: route by the hash and open the screen's preview page.
    router: { options: { hashMode: true } },
    app: {
      head: {
        title: screen,
        script: [{
          tagPosition: "head",
          innerHTML: `if (!location.hash.startsWith("#/")) history.replaceState(null, "", ${JSON.stringify(`#${hashPath}`)});`,
        }],
      },
    },
    experimental: { appManifest: false, payloadExtraction: false },
    // Nuxt UI's web fonts load from /_fonts/, which a file does not have.
    ui: { fonts: false },
    // Nor the studio's own icon address, so the file asks Iconify for icons.
    icon: { provider: "iconify" },
    nitro: {
      static: true,
      output: { dir: outputDir },
      prerender: { routes: ["/"], crawlLinks: false },
    },
    // One script and one stylesheet, with fonts and images as data URLs.
    vite: {
      build: {
        assetsInlineLimit: () => true,
        cssCodeSplit: false,
        rollupOptions: { output: { inlineDynamicImports: true } },
      },
    },
  },
});

// The file is the preview page alone: no other page of the studio goes into its bundle.
nuxt.hook("pages:extend", (pages) => {
  const preview = pages.filter((page) => page.path.startsWith("/preview"));
  pages.splice(0, pages.length, ...preview);
});

// The studio loads every screen in designs/; the file needs only this one.
nuxt.hook("vite:extendConfig", (config) => {
  config.plugins ??= [];
  config.plugins.push({
    name: "export-one-screen",
    enforce: "pre",
    transform(code, id) {
      const file = id.split("?")[0];
      if (file.endsWith("/app/utils/screenLoaders.ts")) {
        return code.replace("\"../../designs/**/*.vue\"", JSON.stringify(`../../designs/${screen}.vue`));
      }
      // One stylesheet holds every chunk's CSS here, so the studio's own stylesheets would end up in the file
      // and repaint the screen. The preview page has no layout; the file needs none of the studio's CSS.
      if (file.endsWith("/app/layouts/default.vue")) {
        return code.replace(/import\s+["']~\/assets\/css\/(?:main|studio)\.css["'];?/g, "");
      }
    },
  });
});

await buildNuxt(nuxt);
await nuxt.close();

const publicDir = join(outputDir, "public");
const html = await readFile(join(publicDir, "index.html"), "utf8");
const asset = (href) => readFile(join(publicDir, href.replace(/^\//, "")), "utf8");

// One chunk needs no import map or preloads; the studio favicon is not part of the screen.
let inlined = html
  .replace(/<script type="importmap">.*?<\/script>/s, "")
  .replace(/<link rel="(?:modulepreload|icon)"[^>]*>/g, "");
for (const [tag, href] of [...inlined.matchAll(/<link rel="stylesheet" href="([^"]+)"[^>]*>/g)]) {
  const css = await asset(href);
  inlined = inlined.replace(tag, () => `<style>${css}</style>`);
}
for (const [tag, src] of [...inlined.matchAll(/<script type="module" src="([^"]+)"[^>]*><\/script>/g)]) {
  const code = (await asset(src)).replace(/<\/script/gi, "<\\/script");
  inlined = inlined.replace(tag, () => `<script type="module">${code}</script>`);
}

const leftovers = [...inlined.matchAll(/(?:src=|href=|url\()["']?(\/[^"')\s>]+)/g)].map((match) => match[1]);
if (leftovers.length) {
  console.warn(`Still loaded from the server (will not open from a file): ${[...new Set(leftovers)].join(", ")}`);
}

await writeFile(outputFile, inlined);
await rm(workDir, { recursive: true, force: true });
console.log(`Exported ${screen} (${(inlined.length / 1024 / 1024).toFixed(1)} MB)`);
