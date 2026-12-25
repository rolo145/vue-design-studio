import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findSystemStylesheet, needsRestart } from "../shared/systemStyles";

async function rootWith(...files: string[]): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
  await mkdir(join(root, "system"), { recursive: true });
  await Promise.all(files.map((file) => writeFile(join(root, "system", file), "")));
  return root;
}

describe("findSystemStylesheet", () => {
  it("finds system/styles.css", async () => {
    expect(findSystemStylesheet(await rootWith("styles.css"))).toBe("system/styles.css");
  });

  it("finds system/styles.scss", async () => {
    expect(findSystemStylesheet(await rootWith("styles.scss"))).toBe("system/styles.scss");
  });

  it("returns null without a stylesheet", async () => {
    expect(findSystemStylesheet(await rootWith("theme.css"))).toBeNull();
  });

  it("refuses two stylesheets", async () => {
    const root = await rootWith("styles.css", "styles.scss");
    expect(() => findSystemStylesheet(root)).toThrow(/styles\.css.*styles\.scss/);
  });
});

describe("needsRestart", () => {
  it("restarts for the files read at startup", () => {
    for (const file of ["system/styles.css", "system/styles.scss", "system/setup.ts"]) {
      expect(needsRestart("/root", `/root/${file}`)).toBeTruthy();
    }
  });

  it("does not restart for other system files", () => {
    expect(needsRestart("/root", "/root/system/components/Button.vue")).toBeFalsy();
    expect(needsRestart("/root", "/root/designs/system/styles.css")).toBeFalsy();
  });
});
