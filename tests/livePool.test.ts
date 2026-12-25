import { describe, expect, it } from "vitest";
import { canMount, LOAD_TIMEOUT_MS, MAX_LOADING, pickEvictions } from "../app/utils/livePool";

function seen(count: number, at: number) {
  return new Map(Array.from({ length: count }, (_, i) => [`s${i}`, at + i]));
}

describe("canMount", () => {
  const ids = Array.from({ length: MAX_LOADING }, (_, i) => `s${i}`);
  const started = (at: number) => new Map(ids.map((id) => [id, at]));

  it("lets a frame start only while fewer than the limit load", () => {
    const loading = started(0);
    expect(canMount(loading, new Set(ids), 100)).toBeFalsy();
    loading.delete("s0");
    expect(canMount(loading, new Set(ids), 100)).toBeTruthy();
  });

  it("does not wait for a frame that left the board or was evicted", () => {
    const loading = started(0);
    expect(canMount(loading, new Set(ids.slice(1)), 100)).toBeTruthy();
    expect(loading.has("s0")).toBeFalsy();
  });

  it("stops waiting for a frame that never reports its load", () => {
    expect(canMount(started(0), new Set(ids), LOAD_TIMEOUT_MS - 1)).toBeFalsy();
    expect(canMount(started(0), new Set(ids), LOAD_TIMEOUT_MS)).toBeTruthy();
  });
});

describe("pickEvictions", () => {
  const now = 100000;

  it("evicts the oldest frame above the limit of 30", () => {
    const lastSeen = seen(31, 0);
    expect(pickEvictions({ lastSeen, visible: new Set(), onBoard: new Set(lastSeen.keys()), now })).toEqual(["s0"]);
  });

  it("always evicts a frame that left the board", () => {
    const lastSeen = new Map([["gone", now], ["kept", now]]);
    expect(pickEvictions({ lastSeen, visible: new Set(), onBoard: new Set(["kept"]), now })).toEqual(["gone"]);
  });

  it("keeps visible frames and frames seen in the last 5000 ms", () => {
    const lastSeen = seen(31, now - 1000);
    expect(pickEvictions({ lastSeen, visible: new Set(), onBoard: new Set(lastSeen.keys()), now })).toEqual([]);
    const old = seen(31, 0);
    expect(pickEvictions({ lastSeen: old, visible: new Set(old.keys()), onBoard: new Set(old.keys()), now })).toEqual([]);
  });

  it("makes room for incoming frames at the limit", () => {
    const lastSeen = seen(30, 0);
    expect(pickEvictions({ lastSeen, visible: new Set(), onBoard: new Set(lastSeen.keys()), now, incoming: 1 })).toEqual(["s0"]);
  });
});
