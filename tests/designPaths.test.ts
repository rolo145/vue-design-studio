import { describe, expect, it } from "vitest";
import { encodePath, isSafeName, parseScreenPath } from "../app/utils/designPaths";

describe("parseScreenPath", () => {
  it("reads a flat screen path", () => {
    expect(parseScreenPath("../../designs/sample/overview.vue")).toBe("sample/overview");
  });

  it("reads a deep screen path", () => {
    expect(parseScreenPath("../../designs/a/01/b.vue")).toBe("a/01/b");
  });

  it("skips helper files and helper folders", () => {
    expect(parseScreenPath("../../designs/a/_c/b.vue")).toBeNull();
    expect(parseScreenPath("../../designs/sample/_helper.vue")).toBeNull();
    expect(parseScreenPath("../../designs/_secret/overview.vue")).toBeNull();
  });
});

describe("encodePath", () => {
  it("encodes each part and keeps slashes", () => {
    expect(encodePath("Café menu/01")).toBe("Caf%C3%A9%20menu/01");
  });
});

describe("isSafeName", () => {
  it("accepts a plain name", () => {
    expect(isSafeName("sample")).toBeTruthy();
  });

  it.each(["..", ".hidden", "a/b", "a\\b", "_x", ""])("rejects %j", (name) => {
    expect(isSafeName(name)).toBeFalsy();
  });
});
