export type Camera = { x: number; y: number; zoom: number };
import type { Frame, Rect } from "../../shared/board";

export type { Frame, Rect };

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 2;

// Below this zoom the labels stop counter-scaling and shrink with the board.
export const LABEL_MIN_SCALE = 0.35;

export function labelScale(zoom: number): number {
  return Math.max(zoom, LABEL_MIN_SCALE);
}

export function panBy(camera: Camera, dx: number, dy: number): Camera {
  return { x: camera.x + dx, y: camera.y + dy, zoom: camera.zoom };
}

// A trackpad pinch sends many small deltas; a mouse wheel notch sends one of about 100,
// or a larger one when the browser merges events while the page is busy. Capping the
// delta keeps a notch to a step of about 1.2× instead of a jump of nearly 3×.
const WHEEL_ZOOM_RATE = 0.01;
const WHEEL_ZOOM_MAX_DELTA = 20;

export function wheelZoomFactor(deltaY: number): number {
  const delta = Math.max(-WHEEL_ZOOM_MAX_DELTA, Math.min(WHEEL_ZOOM_MAX_DELTA, deltaY));
  return Math.exp(-delta * WHEEL_ZOOM_RATE);
}

export function zoomAt(camera: Camera, px: number, py: number, factor: number): Camera {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.zoom * factor));
  const ratio = zoom / camera.zoom;
  return {
    x: px - (px - camera.x) * ratio,
    y: py - (py - camera.y) * ratio,
    zoom,
  };
}

export function isNearViewport(rect: Rect, camera: Camera, vw: number, vh: number, margin: number): boolean {
  const left = rect.x * camera.zoom + camera.x;
  const top = rect.y * camera.zoom + camera.y;
  const right = left + rect.width * camera.zoom;
  const bottom = top + rect.height * camera.zoom;
  return right >= -margin && bottom >= -margin && left <= vw + margin && top <= vh + margin;
}

// The rect whose middle is closest to the middle of the view.
export function nearestToCenter<T extends Rect>(rects: T[], camera: Camera, vw: number, vh: number): T | undefined {
  const x = (vw / 2 - camera.x) / camera.zoom;
  const y = (vh / 2 - camera.y) / camera.zoom;
  const distance = (rect: Rect) => Math.hypot(rect.x + rect.width / 2 - x, rect.y + rect.height / 2 - y);
  return rects.reduce<T | undefined>((best, rect) => best && distance(best) <= distance(rect) ? best : rect, undefined);
}

export function centerOn(rect: Rect, vw: number, vh: number, zoom: number): Camera {
  return {
    x: vw / 2 - (rect.x + rect.width / 2) * zoom,
    y: vh / 2 - (rect.y + rect.height / 2) * zoom,
    zoom,
  };
}

// The view of a canvas kept in the tab, so a reload shows the board where the designer left it.
// It holds the ?frame= focus it was saved under; a different focus in the address centers that frame instead.
export type SavedView = { camera: Camera; focus: string | null };

export function parseSavedView(text: string | null): SavedView | null {
  try {
    const value = text ? JSON.parse(text) : null;
    const camera = value?.camera;
    const valid = camera && [camera.x, camera.y, camera.zoom].every(Number.isFinite) && camera.zoom >= MIN_ZOOM && camera.zoom <= MAX_ZOOM;
    if (!valid || !(value.focus === null || typeof value.focus === "string")) {
      return null;
    }
    return { camera: { x: camera.x, y: camera.y, zoom: camera.zoom }, focus: value.focus };
  } catch {
    return null;
  }
}
