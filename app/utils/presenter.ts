// Presenter mode: the screen alone in a window of its own, with no studio around it.
// Every Present goes to the same window, so presenting one screen after another does not pile up windows.
export function openPresenter(canvas: string, screen: string) {
  const presenter = window.open(`/preview/${encodePath(canvas)}/${encodePath(screen)}`, "studio-presenter", "popup");
  presenter?.focus();
}
