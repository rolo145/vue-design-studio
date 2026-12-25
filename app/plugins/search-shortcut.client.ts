import { SEARCH_MESSAGE } from "../../shared/search";

// Previews and frames are iframes of the studio, and a key pressed inside one never reaches the studio window.
// Inside an iframe, Ctrl+K / ⌘K is passed up to the studio, which opens the palette.
export default defineNuxtPlugin(() => {
  if (window.parent === window) return;

  window.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      window.top?.postMessage({ type: SEARCH_MESSAGE }, window.location.origin);
    }
  });
});
