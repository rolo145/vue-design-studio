import { describe, expect, it } from "vitest";
import { buildHandoffText, findUsedComponents, isLocalOrigin } from "../shared/handoff";

describe("findUsedComponents", () => {
  it("finds PascalCase and kebab-case system components and ignores the rest", () => {
    expect(findUsedComponents("<template><Card/><UButton/><card-row /></template>", ["Card", "CardRow", "Other"]))
      .toEqual(["Card", "CardRow"]);
  });

  it("lists a component once", () => {
    expect(findUsedComponents("<Card /><Card />", ["Card"])).toEqual(["Card"]);
  });
});

describe("buildHandoffText", () => {
  const input = { path: "sample/overview", filePath: "/p/designs/sample/overview.vue", components: [], rulesPath: "/p/system/RULES.md", origin: "http://localhost:3000" };

  it("writes the exact block for the real app", () => {
    expect(buildHandoffText(input))
      .toBe("Design: sample/overview\nFile: /p/designs/sample/overview.vue\nComponents: none\nRules: /p/system/RULES.md\nPreview: http://localhost:3000/preview/sample/overview");
  });

  it("adds the based-on line and uses the full path in the preview", () => {
    expect(buildHandoffText({ ...input, path: "a/02/b", basedOn: "01/c" }))
      .toContain("Rules: /p/system/RULES.md\nBased on: 01/c\nPreview: http://localhost:3000/preview/a/02/b");
  });

  it("joins used components", () => {
    expect(buildHandoffText({ ...input, components: ["A", "B"] })).toContain("Components: A, B\n");
  });
});

describe("buildHandoffText encoding", () => {
  it("encodes only the preview URL", () => {
    const text = buildHandoffText({ path: "Café menu/01/a b", filePath: "/p/designs/Café menu/01/a b.vue", components: [], rulesPath: "/p/RULES.md", origin: "http://localhost:3000" });
    expect(text.includes("Design: Café menu/01/a b\n")).toBeTruthy();
    expect(text.includes("File: /p/designs/Café menu/01/a b.vue\n")).toBeTruthy();
    expect(text.endsWith("Preview: http://localhost:3000/preview/Caf%C3%A9%20menu/01/a%20b")).toBeTruthy();
  });
});

describe("isLocalOrigin", () => {
  it("accepts only localhost origins", () => {
    expect(isLocalOrigin("http://localhost:3000")).toBeTruthy();
    expect(isLocalOrigin("http://127.0.0.1:3001")).toBeTruthy();
    expect(isLocalOrigin("https://example.com")).toBeFalsy();
    expect(isLocalOrigin("http://localhost.example.com")).toBeFalsy();
  });
});
