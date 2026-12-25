import { existsSync, readFileSync, statSync } from "node:fs";
import { relative, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import type { HotPayload, Plugin } from "vite";
import { findSystemStylesheet, needsRestart } from "./shared/systemStyles";
import { isTokenSource, writeTokensCss } from "./shared/tokenFiles";

// The design system's stylesheet and startup code. The studio loads its own CSS only through its layout.
const systemStylesheet = findSystemStylesheet(process.cwd());
const systemSetup = existsSync(resolve(process.cwd(), "system/setup.ts"));

// Vite runs with app/ as its root, so its watcher would not cover designs/ and system/
// and import.meta.glob would miss new files until a restart.
const watchStudioFolders: Plugin = {
  name: "watch-studio-folders",
  configureServer(server) {
    const designs = resolve(process.cwd(), "designs");
    const system = resolve(process.cwd(), "system");
    const stylesheet = systemStylesheet && resolve(process.cwd(), systemStylesheet);

    // Vite adds every file outside its root to the watcher again each time it transforms it, and on macOS
    // each add leaves one more FSEvents listener that lives until the server stops. Every save of a design
    // made the server bigger and every file event slower. A path already added is not added again.
    const added = new Set<string>();
    const { watcher } = server;
    const add = watcher.add.bind(watcher);
    watcher.add = (paths) => {
      const fresh = [paths].flat().filter((path) => {
        const absolute = resolve(path);
        if (added.has(absolute)) {
          return false;
        }
        added.add(absolute);
        return true;
      });
      return fresh.length ? add(fresh) : watcher;
    };

    watcher.add([designs, system]);

    // Tailwind only rescans sources when the stylesheet is processed again,
    // so classes in a new file would be missing until a restart.
    server.watcher.on("add", (path) => {
      if (stylesheet && path.endsWith(".vue") && (path.startsWith(designs) || path.startsWith(system))) {
        for (const module of server.moduleGraph.getModulesByFile(stylesheet) ?? []) {
          void server.reloadModule(module);
        }
      }
    });
  },
};

// Nuxt keeps the last compile error and shows it to every page that opens, until the file that failed is
// saved again. When the failure came from a file it imports (a stylesheet briefly missing while something
// rewrites it), fixing that file clears nothing, and random frames keep showing the old error. A change in
// designs/ or system/ is therefore announced as a change of the failed file too, so Nuxt compiles it again.
const clearStaleCompileErrors: Plugin = {
  name: "clear-stale-compile-errors",
  configureServer(server) {
    const folders = [resolve(process.cwd(), "designs"), resolve(process.cwd(), "system")];
    const hot = server.environments.client?.hot;
    if (!hot) {
      return;
    }
    let failed: string | undefined;
    const send = hot.send.bind(hot) as (...args: unknown[]) => void;
    hot.send = ((payload: HotPayload | string, ...rest: unknown[]) => {
      if (typeof payload === "object" && payload.type === "error") {
        failed = (payload.err.loc?.file ?? payload.err.id)?.split("?")[0];
      } else if (typeof payload === "object" && payload.type === "custom" && payload.event === "nuxt:dev:error:clear") {
        failed = undefined;
      }
      send(payload, ...rest);
    }) as typeof hot.send;
    for (const event of ["add", "change"] as const) {
      server.watcher.on(event, (path) => {
        if (failed && path !== failed && folders.some((folder) => path.startsWith(folder))) {
          server.watcher.emit("change", failed);
        }
      });
    }
  },
};

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2024-11-01",
  ssr: false,
  // Every frame on the board is an iframe of the studio, so devtools would load once per frame.
  devtools: { enabled: false },

  alias: {
    // The design system's stylesheet as text: the preview pages put it into their own page only, so it never
    // reaches the studio's interface.
    "#system-styles-inline": `${resolve(process.cwd(), systemStylesheet ?? "app/assets/css/no-system-styles.css")}?inline`,
  },

  runtimeConfig: {
    public: { systemStylesheet: systemStylesheet ?? "" },
  },

  // What the design system's components need at startup (i18n, a store, directives). Never styles.
  plugins: systemSetup ? ["~~/system/setup.ts"] : [],

  app: {
    head: {
      link: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
    },
  },

  vite: {
    vue: {
      script: {
        // Vue reads imported prop types through an API TypeScript 7 does not have. With this,
        // defineProps<Imported>() works for relative imports; "~/" ones still fail the build.
        fs: {
          fileExists: (file: string) => statSync(file, { throwIfNoEntry: false })?.isFile() ?? false,
          readFile: (file: string) => readFileSync(file, "utf8"),
        },
      },
    },
    plugins: [
      tailwindcss(),
      watchStudioFolders,
      clearStaleCompileErrors,
    ],
    // reka-ui is pre-bundled into one file; see the module below that lets Vite do it. marked is listed because
    // Vite would find it only when a page with a document opens, and then reload every open page.
    optimizeDeps: { include: ["reka-ui", "marked"] },
  },

  components: [
    { path: "~/components", pathPrefix: false },
    // Only .vue: helpers kept next to a component (types, constants) are not components.
    { path: "~~/system/components", pathPrefix: false, extensions: ["vue"] },
  ],

  modules: [
    // system/theme/tokens.css is generated from system/theme/tokens.json and its modes: on start (dev and build) and on every
    // save of a token file. Bad tokens are reported and the last good tokens.css stays, so the studio keeps running.
    (_options, nuxt) => {
      const root = process.cwd();
      const generate = () => {
        const { errors } = writeTokensCss(root);
        for (const error of errors) {
          console.error(`[tokens] ${error.path}: ${error.message}`);
        }
      };
      generate();
      nuxt.hook("vite:serverCreated", (server) => {
        for (const event of ["add", "change", "unlink"] as const) {
          server.watcher.on(event, (path) => {
            if (isTokenSource(root, path)) {
              generate();
            }
          });
        }
      });
    },
    // Nuxt watches only app/; new components in system/ must be announced so they register without a restart.
    (_options, nuxt) => {
      nuxt.hook("vite:serverCreated", (server) => {
        const root = process.cwd();
        const systemComponents = resolve(root, "system/components");
        for (const event of ["add", "unlink"] as const) {
          server.watcher.on(event, (path) => {
            if (path.startsWith(systemComponents)) {
              void nuxt.callHook("builder:watch", event, relative(nuxt.options.srcDir, path));
            }
            // The system's stylesheet and setup are read at startup: a new, renamed or removed one restarts the studio.
            if (needsRestart(root, path)) {
              void nuxt.callHook("restart", { hard: true });
            }
          });
        }
      });
    },
    // Nuxt UI puts reka-ui in build.transpile, which keeps Vite from pre-bundling it, so every frame
    // would load reka-ui as hundreds of separate files. Drop it after Nuxt UI has added it.
    (_options, nuxt) => {
      nuxt.hook("modules:done", () => {
        const transpile = nuxt.options.build.transpile;
        transpile.splice(0, transpile.length, ...transpile.filter((entry) => entry !== "reka-ui"));
      });
    },
    "@nuxt/ui",
    "@vueuse/nuxt",
  ],

  // Icons come from the installed @iconify-json packages. Without a server-rendered app the default is
  // api.iconify.design: slower, missing offline, and it tells others which icons a design uses.
  icon: { provider: "server" },

  ui: {
    colorMode: false,
  },
});
