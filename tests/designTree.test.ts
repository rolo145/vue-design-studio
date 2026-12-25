import { describe, expect, it } from "vitest";
import { isRoundName, isSafePath, parentPath, parseRoundMeta, roundName, roundNumber, screenPosition, type DesignRound } from "../shared/designTree";

describe("round names", () => {
  it("recognises round names", () => {
    expect(isRoundName("01")).toBeTruthy();
    expect(isRoundName("02-vylepsene")).toBeTruthy();
    expect(isRoundName("100")).toBeTruthy();
    for (const name of ["1", "a01", "01x", "", "01-"]) {
      expect(isRoundName(name)).toBeFalsy();
    }
  });

  it("reads the round number", () => {
    expect(roundNumber("02-vylepsene")).toBe(2);
    expect(roundNumber("10")).toBe(10);
  });
});

describe("isSafePath", () => {
  it("accepts safe segments only", () => {
    expect(isSafePath(["a", "b"])).toBeTruthy();
    for (const path of [[], ["a", ".."], ["_x"], ["a", ""], ["a/b"]]) {
      expect(isSafePath(path)).toBeFalsy();
    }
  });
});

describe("parseRoundMeta", () => {
  it("treats missing text as empty metadata", () => {
    expect(parseRoundMeta(null)).toEqual({ meta: {}, invalid: false });
  });

  it("flags broken or non-object JSON", () => {
    expect(parseRoundMeta("{bad").invalid).toBeTruthy();
    expect(parseRoundMeta("[1]").invalid).toBeTruthy();
    expect(parseRoundMeta("null").invalid).toBeTruthy();
    expect(parseRoundMeta("{bad").meta).toEqual({});
  });

  it("keeps only well-typed fields", () => {
    const text = JSON.stringify({ title: "T", description: 3, sources: { a: "b", c: 1 } });
    expect(parseRoundMeta(text)).toEqual({ meta: { title: "T", sources: { a: "b" } }, invalid: false });
  });
});

describe("screenPosition", () => {
  function round(name: string, screens: string[]): DesignRound {
    return { name, title: name, description: "", invalid: false, screens, sources: {}, modified: {} };
  }
  const rounds = [round("01", ["01/a", "01/b"]), round("02", ["02/a"])];

  it("steps through the screens round after round", () => {
    expect(screenPosition(rounds, "01/b")).toEqual({ index: 1, total: 3, prev: "01/a", next: "02/a", round: rounds[0] });
  });

  it("has no step before the first screen or after the last", () => {
    expect(screenPosition(rounds, "01/a")).toMatchObject({ index: 0, prev: null, next: "01/b" });
    expect(screenPosition(rounds, "02/a")).toMatchObject({ index: 2, prev: "01/b", next: null, round: rounds[1] });
  });

  it("knows nothing of a screen that is not on the canvas", () => {
    expect(screenPosition(rounds, "03/x")).toEqual({ index: -1, total: 3, prev: null, next: null, round: null });
  });
});

describe("parentPath", () => {
  it("drops the last segment, and gives the top level for a top-level design", () => {
    expect(parentPath("app/home/start")).toBe("app/home");
    expect(parentPath("app")).toBe("");
  });
});

describe("roundName", () => {
  const round = (name: string | null, title: string): DesignRound =>
    ({ name, title, description: "", invalid: false, screens: [], sources: {}, modified: {} });

  it("keeps a round's own title with its number", () => {
    expect(roundName(round("02-header", "Less crowded header"))).toEqual({ number: 2, title: "Less crowded header" });
  });

  it("calls a round without a title a design, never a round", () => {
    expect(roundName(round("01", "Round 1"))).toEqual({ number: 1, title: "Design 1" });
  });

  it("has no number for a canvas without rounds", () => {
    expect(roundName(round(null, "Screens"))).toEqual({ number: null, title: "Screens" });
  });
});
