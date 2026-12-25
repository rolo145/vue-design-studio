import { describe, expect, it } from "vitest";
import { centerOn, isNearViewport, labelScale, nearestToCenter, panBy, parseSavedView, wheelZoomFactor, zoomAt } from "../app/utils/camera";

describe("panBy", () => {
  it("moves the camera without changing zoom", () => {
    expect(panBy({ x: 10, y: 20, zoom: 0.5 }, 5, -5)).toEqual({ x: 15, y: 15, zoom: 0.5 });
  });
});

describe("zoomAt", () => {
  it("keeps the point under the cursor in place", () => {
    const camera = zoomAt({ x: 100, y: 50, zoom: 1 }, 300, 200, 2);
    expect((300 - camera.x) / camera.zoom).toBeCloseTo(200);
    expect((200 - camera.y) / camera.zoom).toBeCloseTo(150);
  });

  it("clamps zoom between 0.1 and 2", () => {
    expect(zoomAt({ x: 0, y: 0, zoom: 2 }, 0, 0, 10).zoom).toBe(2);
    expect(zoomAt({ x: 0, y: 0, zoom: 0.1 }, 0, 0, 0.1).zoom).toBe(0.1);
  });
});

describe("isNearViewport", () => {
  const camera = { x: 0, y: 0, zoom: 1 };

  it("is false for a frame far outside the view", () => {
    expect(isNearViewport({ x: 5000, y: 0, width: 100, height: 100 }, camera, 1000, 800, 200)).toBeFalsy();
  });

  it("is true inside the margin and accounts for zoom", () => {
    expect(isNearViewport({ x: 1100, y: 0, width: 100, height: 100 }, camera, 1000, 800, 200)).toBeTruthy();
    expect(isNearViewport({ x: 5000, y: 0, width: 100, height: 100 }, { x: 0, y: 0, zoom: 0.1 }, 1000, 800, 200)).toBeTruthy();
  });
});

describe("nearestToCenter", () => {
  const frames = [0, 1000, 2000].map((x) => ({ x, y: 0, width: 800, height: 600 }));

  it("picks the frame closest to the middle of the view, whatever the order", () => {
    expect(nearestToCenter(frames, { x: 0, y: 0, zoom: 1 }, 800, 600)).toBe(frames[0]);
    expect(nearestToCenter(frames, { x: -2000, y: 0, zoom: 1 }, 800, 600)).toBe(frames[2]);
    expect(nearestToCenter(frames, { x: 0, y: 0, zoom: 0.5 }, 1400, 300)).toBe(frames[1]);
  });

  it("picks nothing when no frame waits", () => {
    expect(nearestToCenter([], { x: 0, y: 0, zoom: 1 }, 800, 600)).toBeUndefined();
  });
});

describe("centerOn", () => {
  it("centres the rect in the viewport and keeps the given zoom", () => {
    expect(centerOn({ x: 100, y: 200, width: 400, height: 200 }, 1000, 800, 0.5)).toEqual({ x: 350, y: 250, zoom: 0.5 });
  });
});

describe("labelScale", () => {
  it("follows zoom down to the cap and stops there", () => {
    expect(labelScale(1)).toBe(1);
    expect(labelScale(0.35)).toBe(0.35);
    expect(labelScale(0.1)).toBe(0.35);
  });
});

describe("wheelZoomFactor", () => {
  it("zooms in for a negative delta and out for a positive one", () => {
    expect(wheelZoomFactor(-5)).toBeGreaterThan(1);
    expect(wheelZoomFactor(5)).toBeLessThan(1);
  });

  it("follows small pinch deltas smoothly", () => {
    expect(wheelZoomFactor(-3)).toBeCloseTo(Math.exp(0.03));
  });

  it("limits one mouse wheel notch to a small step", () => {
    expect(wheelZoomFactor(-103)).toBeLessThanOrEqual(1.25);
    expect(wheelZoomFactor(103)).toBeGreaterThanOrEqual(1 / 1.25);
  });
});

describe("parseSavedView", () => {
  it("reads a saved camera and focus", () => {
    expect(parseSavedView("{\"camera\":{\"x\":1,\"y\":-2,\"zoom\":0.5},\"focus\":\"a\"}")).toEqual({ camera: { x: 1, y: -2, zoom: 0.5 }, focus: "a" });
    expect(parseSavedView("{\"camera\":{\"x\":1,\"y\":2,\"zoom\":1},\"focus\":null}")?.focus).toBeNull();
  });

  it("ignores missing, broken or out-of-range values", () => {
    expect(parseSavedView(null)).toBeNull();
    expect(parseSavedView("{")).toBeNull();
    expect(parseSavedView("{\"camera\":{\"x\":1,\"y\":2,\"zoom\":9},\"focus\":null}")).toBeNull();
    expect(parseSavedView("{\"camera\":{\"x\":\"1\",\"y\":2,\"zoom\":1},\"focus\":null}")).toBeNull();
    expect(parseSavedView("{\"camera\":{\"x\":1,\"y\":2,\"zoom\":1}}")).toBeNull();
  });
});
