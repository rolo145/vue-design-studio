import { describe, expect, it } from "vitest";
import { markSeen, screenChanges } from "../shared/seen";

describe("screenChanges", () => {
  it("reports nothing before the first look", () => {
    expect(screenChanges({ a: 5 }, undefined)).toEqual({});
  });

  it("marks added and edited screens", () => {
    expect(screenChanges({ a: 5, b: 9, c: 3 }, { a: 5, b: 4 })).toEqual({ b: "changed", c: "new" });
  });
});

describe("markSeen", () => {
  it("records the current time of the looked-at screens and keeps the rest", () => {
    expect(markSeen({ a: 5, b: 9, c: 3 }, { a: 5, b: 4 }, ["b"])).toEqual({ a: 5, b: 9 });
  });

  it("records every screen on the first look and drops removed ones", () => {
    expect(markSeen({ a: 5, b: 9 }, { gone: 1 }, ["a", "b"])).toEqual({ a: 5, b: 9 });
  });
});
