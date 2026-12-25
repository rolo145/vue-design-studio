import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { describeGaps, findMissingLogs } from "../.claude/hooks/check-logs.mjs";

let designs: string;

async function put(path: string, text = "") {
  await mkdir(join(designs, path, ".."), { recursive: true });
  await writeFile(join(designs, path), text);
}

beforeEach(async () => {
  designs = join(await mkdtemp(join(tmpdir(), "vue-design-studio-")), "designs");
});

describe("findMissingLogs", () => {
  it("passes a canvas whose log has a section per round", async () => {
    await put("area/home/01/a.vue");
    await put("area/home/02-logo/b.vue");
    await put("area/home/log.md", "# Home\n\n## 01 · First\n\n## 02-logo · Logo\n");
    expect(findMissingLogs(designs)).toEqual([]);
  });

  it("reports a canvas without log.md and a round without a section", async () => {
    await put("home/01/a.vue");
    await put("settings/01/a.vue");
    await put("settings/02-x/a.vue");
    await put("settings/log.md", "## 01\n");
    expect(findMissingLogs(designs)).toEqual([
      { canvas: "home", log: false, missing: ["01"] },
      { canvas: "settings", log: true, missing: ["02-x"] },
    ]);
    expect(describeGaps(findMissingLogs(designs))).toContain("designs/home has no log.md");
  });

  it("ignores screens outside rounds, empty rounds and helper folders", async () => {
    await put("flat/a.vue");
    await put("empty/01/round.json", "{}");
    await put("helpers/_components/01/a.vue");
    expect(findMissingLogs(designs)).toEqual([]);
  });

  it("does not take a longer round name for a shorter one", async () => {
    await put("c/02/a.vue");
    await put("c/log.md", "## 02-other\n");
    expect(findMissingLogs(designs)).toEqual([{ canvas: "c", log: true, missing: ["02"] }]);
  });
});

describe("this studio's designs", () => {
  it("have a log section for every round", () => {
    expect(describeGaps(findMissingLogs(join(process.cwd(), "designs")))).toBe("");
  });
});
