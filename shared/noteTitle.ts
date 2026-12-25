// A note's card is titled by the note's first heading; the text under it is the rest. A note without a heading at
// its top is titled by its file name and shows all its text.
export function noteTitle(text: string, file: string): { title: string; body: string } {
  const match = /^\s*#{1,6}\s+(.+?)\s*#*\s*(?:\n|$)/.exec(text);
  if (!match) {
    return { title: file, body: text };
  }
  return { title: match[1]!, body: text.slice(match[0].length).replace(/^\s*\n/, "") };
}

// The file a new note of a screen gets: <screen>.md for its first, then <screen>.<title>.md, with a number when
// that is taken too. `taken` are the ids of the canvas's notes.
export function newNoteId(screen: string, text: string, taken: string[]): string {
  if (!taken.includes(screen)) {
    return screen;
  }
  const title = noteTitle(text, "").title;
  const slug = title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "note";
  let id = `${screen}.${slug}`;
  for (let n = 2; taken.includes(id); n += 1) {
    id = `${screen}.${slug}-${n}`;
  }
  return id;
}
