// Context menus on the board open at the pointer on a right click, as in a desktop app. A frame or a note
// opens its own menu, the empty board the board's. Text fields and the parts marked `data-browser-menu`
// (the toolbar, the comments) keep the browser's menu, so copy and paste still work there.

// The press that opens a context menu: the right button, or Ctrl with the left one on a Mac. The board neither
// pans nor captures the pointer on it, or the menu would open somewhere else than under the pointer.
export function isContextPress(event: PointerEvent): boolean {
  return event.button === 2 || (event.button === 0 && event.ctrlKey);
}

const BROWSER_MENU = "input, textarea, select, [contenteditable]:not([contenteditable='false']), [data-browser-menu]";

export function keepsBrowserMenu(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(BROWSER_MENU) !== null;
}
