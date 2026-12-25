import { describe, expect, it } from "vitest";
import { canvasToReopen, hasSubnav } from "../app/utils/navigation";

describe("hasSubnav", () => {
  it("is off on the home page and the designs overview", () => {
    expect(hasSubnav("/")).toBeFalsy();
    expect(hasSubnav("/designs")).toBeFalsy();
  });

  it("is on inside a board and the design system", () => {
    expect(hasSubnav("/designs/sample")).toBeTruthy();
    expect(hasSubnav("/system")).toBeTruthy();
  });
});

describe("canvasToReopen", () => {
  it("reopens the last canvas once, when it still exists", () => {
    expect(canvasToReopen("app/home", ["app/home", "brand/logo"], false)).toBe("app/home");
    expect(canvasToReopen("app/home", ["app/home"], true)).toBeNull();
    expect(canvasToReopen("gone", ["app/home"], false)).toBeNull();
    expect(canvasToReopen(null, ["app/home"], false)).toBeNull();
  });
});
