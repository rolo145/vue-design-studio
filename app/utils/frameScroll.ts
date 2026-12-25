// Comment positions are page coordinates of the screen: where the point is with every scroll container
// at its start. The pins on the board subtract the scroll the screen in the frame has now.

type Point = { x: number; y: number };

// Elements inside a frame that have scrolled at least once. The others contribute no scroll.
const scrolled = new WeakMap<Document, Set<Element>>();

function scrolledIn(doc: Document): Set<Element> {
  let set = scrolled.get(doc);
  if (!set) {
    set = new Set();
    scrolled.set(doc, set);
  }
  return set;
}

// Calls back on every scroll in the frame's page, of the window or of any element in it.
export function trackFrameScroll(iframe: HTMLIFrameElement, onScroll: () => void): (() => void) | null {
  const doc = iframe.contentDocument;
  if (!doc) {
    return null;
  }
  const listener = (event: Event) => {
    if (event.target instanceof doc.defaultView!.Element && event.target !== doc.documentElement && event.target !== doc.body) {
      scrolledIn(doc).add(event.target);
    }
    onScroll();
  };
  doc.addEventListener("scroll", listener, { capture: true, passive: true });
  return () => doc.removeEventListener("scroll", listener, { capture: true });
}

function isPageRoot(doc: Document, element: Element): boolean {
  return element === doc.documentElement || element === doc.body;
}

// Scroll of the element's ancestor containers, without the window.
function ancestorScroll(doc: Document, element: Element): Point {
  const sum = { x: 0, y: 0 };
  for (let parent = element.parentElement; parent && !isPageRoot(doc, parent); parent = parent.parentElement) {
    sum.x += parent.scrollLeft;
    sum.y += parent.scrollTop;
  }
  return sum;
}

// A point visible in the frame now, to page coordinates.
export function frameToPage(iframe: HTMLIFrameElement | null, point: Point): Point {
  const doc = iframe?.contentDocument;
  const view = doc?.defaultView;
  if (!doc || !view) {
    return point;
  }
  const hit = doc.elementFromPoint(point.x, point.y);
  const inner = hit ? ancestorScroll(doc, hit) : { x: 0, y: 0 };
  if (hit && !isPageRoot(doc, hit)) {
    inner.x += hit.scrollLeft;
    inner.y += hit.scrollTop;
  }
  return { x: point.x + inner.x + view.scrollX, y: point.y + inner.y + view.scrollY };
}

// A page point to where it is in the frame now; null when it is scrolled out of sight.
export function pageToFrame(iframe: HTMLIFrameElement | null, point: Point): Point | null {
  const doc = iframe?.contentDocument;
  const view = doc?.defaultView;
  if (!doc || !view) {
    return point;
  }
  let x = point.x - view.scrollX;
  let y = point.y - view.scrollY;
  const containers: DOMRect[] = [];
  for (const element of scrolledIn(doc)) {
    if (!element.isConnected || (element.scrollLeft === 0 && element.scrollTop === 0)) {
      continue;
    }
    // Where the container's content would be with every scroll at its start.
    const box = element.getBoundingClientRect();
    const outer = ancestorScroll(doc, element);
    const left = box.left + outer.x + view.scrollX + element.clientLeft;
    const top = box.top + outer.y + view.scrollY + element.clientTop;
    if (point.x >= left && point.x <= left + element.scrollWidth && point.y >= top && point.y <= top + element.scrollHeight) {
      x -= element.scrollLeft;
      y -= element.scrollTop;
      containers.push(box);
    }
  }
  const inside = (rect: { left: number; top: number; right: number; bottom: number }) =>
    x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  if (!inside({ left: 0, top: 0, right: view.innerWidth, bottom: view.innerHeight }) || !containers.every(inside)) {
    return null;
  }
  return { x, y };
}
