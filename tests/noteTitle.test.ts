import { describe, expect, it } from "vitest";
import { newNoteId, noteTitle } from "../shared/noteTitle";

describe("noteTitle", () => {
  it("takes the first heading as the title and leaves the rest as the text", () => {
    expect(noteTitle("# Why on hover\n\nThe actions show on hover.\n", "02/b.md")).toEqual({ title: "Why on hover", body: "The actions show on hover.\n" });
  });

  it("takes a heading of any level at the top", () => {
    expect(noteTitle("\n## Brief\nText", "brief.md").title).toBe("Brief");
  });

  it("falls back to the file name when the note starts with text", () => {
    expect(noteTitle("Just text.\n# Later", "brief.md")).toEqual({ title: "brief.md", body: "Just text.\n# Later" });
  });
});

describe("newNoteId", () => {
  it("gives a screen's first note the screen's name, the next ones their title", () => {
    expect(newNoteId("02/c-grid", "# Why grid cards", [])).toBe("02/c-grid");
    expect(newNoteId("02/c-grid", "# Why grid cards", ["02/c-grid"])).toBe("02/c-grid.why-grid-cards");
    expect(newNoteId("02/c-grid", "# Prečo mriežka", ["02/c-grid"])).toBe("02/c-grid.preco-mriezka");
  });

  it("adds a number when that name is taken, and calls a note without a title a note", () => {
    expect(newNoteId("a", "# Why", ["a", "a.why"])).toBe("a.why-2");
    expect(newNoteId("a", "just text", ["a"])).toBe("a.note");
  });
});
