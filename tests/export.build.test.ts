import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { exportScreen } from "../server/utils/exportScreen";

// A real build of one screen: slow, but the only way to see which CSS ends up in the file.
const root = process.cwd();
const folder = join(root, "designs/zz-export-test");

async function textOf(dir: string): Promise<string> {
  const files = await readdir(dir, { recursive: true }).catch(() => []);
  const texts = await Promise.all(files.filter((file) => /\.(vue|ts|css)$/.test(file))
    .map((file) => readFile(join(dir, file), "utf8").catch(() => "")));
  return texts.join("\n");
}

// A spacing utility the studio interface uses that no design, no system file and no Nuxt UI theme uses,
// so finding it in the file can only mean the studio's classes leaked in.
async function studioOnlyUtility(): Promise<string | undefined> {
  const studio = await textOf(join(root, "app"));
  const others = (await Promise.all(["designs", "system", ".nuxt/ui"].map((dir) => textOf(join(root, dir))))).join("\n");
  const candidates = new Set(studio.match(/\b(?:p|m|px|py|pl|pr|pt|pb|mx|my|gap)-\d+\b/g) ?? []);
  return [...candidates].find((name) => !new RegExp(`\\b${name}\\b`).test(others));
}

describe("exportScreen", () => {
  it("exported screen carries no studio CSS", async () => {
    await mkdir(join(folder, "check/01"), { recursive: true });
    await writeFile(join(folder, "check/01/a.vue"), "<template>\n  <div class=\"p-6 text-muted\">Export check</div>\n</template>\n");
    // Other tests read the real designs/ meanwhile: a canvas needs its log.
    await writeFile(join(folder, "check/log.md"), "# Check\n\n## 01\n");
    try {
      const html = await exportScreen(root, "zz-export-test/check/01/a");
      // Booleans, not the file: a failure would otherwise print megabytes of HTML.
      expect(html.includes("Export check")).toBeTruthy();
      expect(html.includes("--ui-text-muted")).toBeTruthy();
      expect(html.includes("--studio-css")).toBeFalsy();
      // The screen's own utilities are there; utilities only the studio interface uses are not.
      expect(html.includes(".p-6{")).toBeTruthy();
      const probe = await studioOnlyUtility();
      expect(probe).toBeTruthy();
      expect(html.includes(`.${probe}{`)).toBeFalsy();
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  }, 300_000);
});
