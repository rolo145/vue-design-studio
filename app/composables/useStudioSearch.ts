// Whether the Ctrl+K palette is open; shared by the palette and the rail button.
export function useStudioSearch() {
  return useState("studio-search-open", () => false);
}
