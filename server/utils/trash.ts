import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { canvasNotes, parseBoard, serializeBoard, type Board, type Frame, type NotePlace } from "../../shared/board";
import { parseComments, serializeComments, type Comment } from "../../shared/comments";
import { findNode, isSafePath } from "../../shared/designTree";
import { scanDesigns } from "./designs";

// A deleted screen goes to its canvas's trash, designs/<canvas>/.trash/<id>/: its .vue and its note (.md) under
// the same path as in the canvas, its comments (comments.json), and in deleted.json its name and where its frame
// and note stood. A deleted note goes there alone, with where its card stood. The studio never lists the trash
// (names starting with "." are skipped); restoring puts all of it back.

export class TrashError extends Error {
  constructor(public statusCode: 400 | 404 | 409, message: string) {
    super(message);
  }
}

const TRASH = ".trash";

// `notes` are the screen's notes (<screen>.md, <screen>.<name>.md) with where their cards stood.
type Saved = { screen: string; deletedAt: string; frame: Frame | null; notes: { id: string; place: NotePlace | null }[] };

const noteFile = (base: string, id: string) => join(base, ...`${id}.md`.split("/"));

function canvasDir(root: string, canvas: string) {
  return join(root, "designs", ...canvas.split("/"));
}

async function exists(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null)) !== null;
}

async function writeAtomic(path: string, text: string) {
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporary, text);
  await rename(temporary, path);
}

async function readJson<T>(path: string, parse: (text: string) => T, fallback: T): Promise<T> {
  const text = await readFile(path, "utf8").catch(() => null);
  if (text === null) {
    return fallback;
  }
  try {
    return parse(text);
  } catch {
    return fallback;
  }
}

async function move(from: string, to: string) {
  await mkdir(dirname(to), { recursive: true });
  await rename(from, to);
}

// Moves a screen, its notes and its comments to the canvas's trash. Returns the trash entry to restore it from.
export async function deleteScreen(root: string, canvas: string, screen: string): Promise<{ trash: string }> {
  const node = isSafePath(canvas.split("/")) ? findNode(await scanDesigns(root), canvas) : null;
  if (!node) {
    throw new TrashError(404, `Folder ${canvas} does not exist.`);
  }
  if (!node.rounds.some((round) => round.screens.includes(screen))) {
    throw new TrashError(404, `Screen ${screen} is not on this canvas.`);
  }
  const dir = canvasDir(root, canvas);
  const trash = `${Date.now()}-${randomUUID().slice(0, 8)}`;
  const target = join(dir, TRASH, trash);
  const parts = screen.split("/");

  const board = await readJson<Board>(join(dir, "board.json"), parseBoard, { frames: [] });
  const noteIds = canvasNotes(node.rounds, node.notes).filter((ref) => ref.screen === screen).map((ref) => ref.id);
  const saved: Saved = {
    screen,
    deletedAt: new Date().toISOString(),
    frame: board.frames.find((frame) => frame.screen === screen) ?? null,
    notes: noteIds.map((id) => ({ id, place: board.notes?.find((place) => place.note === id) ?? null })),
  };

  await move(join(dir, ...parts.slice(0, -1), `${parts.at(-1)}.vue`), join(target, ...parts.slice(0, -1), `${parts.at(-1)}.vue`));
  for (const id of noteIds) {
    await move(noteFile(dir, id), noteFile(target, id));
  }

  const comments = await readJson<Comment[]>(join(dir, "comments.json"), parseComments, []);
  const own = comments.filter((comment) => comment.screen === screen);
  if (own.length > 0) {
    await writeFile(join(target, "comments.json"), serializeComments(own));
    await writeAtomic(join(dir, "comments.json"), serializeComments(comments.filter((comment) => comment.screen !== screen)));
  }
  await writeFile(join(target, "deleted.json"), `${JSON.stringify(saved, null, 2)}\n`);
  return { trash };
}

// Puts a deleted screen back where it was: its files, its comments, and its frame and note where they stood.
export async function restoreScreen(root: string, canvas: string, trash: string): Promise<{ screen: string }> {
  if (!isSafePath(canvas.split("/")) || !/^[\w-]+$/.test(trash)) {
    throw new TrashError(400, "Invalid trash entry.");
  }
  const dir = canvasDir(root, canvas);
  const source = join(dir, TRASH, trash);
  const saved = await readJson<Saved | null>(join(source, "deleted.json"), (text) => JSON.parse(text) as Saved, null);
  if (!saved || typeof saved.screen !== "string" || !isSafePath(saved.screen.split("/"))) {
    throw new TrashError(404, "This screen is no longer in the trash.");
  }
  const parts = saved.screen.split("/");
  const file = (base: string, extension: string) => join(base, ...parts.slice(0, -1), `${parts.at(-1)}${extension}`);
  if (await exists(file(dir, ".vue"))) {
    throw new TrashError(409, `A screen ${saved.screen} is on the canvas again; it was not replaced.`);
  }

  await move(file(source, ".vue"), file(dir, ".vue"));
  // deleted.json is a file on disk: only notes of this screen, with safe names and matching places, go back.
  const ownNote = (id: unknown): id is string =>
    typeof id === "string" && isSafePath(id.split("/")) && (id === saved.screen || id.startsWith(`${saved.screen}.`));
  const savedNotes = (Array.isArray(saved.notes) ? saved.notes : [])
    .filter((entry) => ownNote(entry?.id))
    .map(({ id, place }) => ({
      id,
      place: place && place.note === id && Number.isFinite(place.x) && Number.isFinite(place.y) ? place : null,
    }));
  for (const { id } of savedNotes) {
    if (await exists(noteFile(source, id)) && !(await exists(noteFile(dir, id)))) {
      await move(noteFile(source, id), noteFile(dir, id));
    }
  }

  const own = await readJson<Comment[]>(join(source, "comments.json"), parseComments, []);
  if (own.length > 0) {
    const comments = await readJson<Comment[]>(join(dir, "comments.json"), parseComments, []);
    const ids = new Set(comments.map((comment) => comment.id));
    await writeAtomic(join(dir, "comments.json"), serializeComments([...comments, ...own.filter((comment) => !ids.has(comment.id))]));
  }

  const boardFile = join(dir, "board.json");
  const board = await readJson<Board>(boardFile, parseBoard, { frames: [] });
  const frame = saved.frame && saved.frame.screen === saved.screen && Number.isFinite(saved.frame.x) && Number.isFinite(saved.frame.y) ? saved.frame : null;
  const frames = frame ? [...board.frames.filter((item) => item.screen !== saved.screen), frame] : board.frames;
  const places = savedNotes.flatMap(({ place }) => (place ? [place] : []));
  const notes = [...(board.notes ?? []).filter((place) => !places.some((other) => other.note === place.note)), ...places];
  await writeAtomic(boardFile, serializeBoard({ ...board, frames, ...(notes.length > 0 ? { notes } : {}) }));

  await rm(source, { recursive: true, force: true });
  return { screen: saved.screen };
}

type SavedNote = { note: string; deletedAt: string; place: NotePlace | null };

// Moves a note's .md file to the canvas's trash. Returns the trash entry to restore it from.
export async function deleteNote(root: string, canvas: string, note: string): Promise<{ trash: string }> {
  const node = isSafePath(canvas.split("/")) ? findNode(await scanDesigns(root), canvas) : null;
  if (!node) {
    throw new TrashError(404, `Folder ${canvas} does not exist.`);
  }
  if (!canvasNotes(node.rounds, node.notes).some((ref) => ref.id === note)) {
    throw new TrashError(404, `Note ${note} is not on this canvas.`);
  }
  const dir = canvasDir(root, canvas);
  const trash = `${Date.now()}-${randomUUID().slice(0, 8)}`;
  const target = join(dir, TRASH, trash);
  const board = await readJson<Board>(join(dir, "board.json"), parseBoard, { frames: [] });
  const saved: SavedNote = { note, deletedAt: new Date().toISOString(), place: board.notes?.find((place) => place.note === note) ?? null };
  await move(join(dir, ...`${note}.md`.split("/")), join(target, ...`${note}.md`.split("/")));
  await writeFile(join(target, "deleted.json"), `${JSON.stringify(saved, null, 2)}\n`);
  return { trash };
}

// Puts a deleted note back, with its card where it stood.
export async function restoreNote(root: string, canvas: string, trash: string): Promise<{ note: string }> {
  if (!isSafePath(canvas.split("/")) || !/^[\w-]+$/.test(trash)) {
    throw new TrashError(400, "Invalid trash entry.");
  }
  const dir = canvasDir(root, canvas);
  const source = join(dir, TRASH, trash);
  const saved = await readJson<SavedNote | null>(join(source, "deleted.json"), (text) => JSON.parse(text) as SavedNote, null);
  if (!saved || typeof saved.note !== "string" || !isSafePath(saved.note.split("/"))) {
    throw new TrashError(404, "This note is no longer in the trash.");
  }
  const file = (base: string) => join(base, ...`${saved.note}.md`.split("/"));
  if (await exists(file(dir))) {
    throw new TrashError(409, `A note ${saved.note}.md is on the canvas again; it was not replaced.`);
  }
  await move(file(source), file(dir));
  if (saved.place && saved.place.note === saved.note && Number.isFinite(saved.place.x) && Number.isFinite(saved.place.y)) {
    const boardFile = join(dir, "board.json");
    const board = await readJson<Board>(boardFile, parseBoard, { frames: [] });
    const notes = [...(board.notes ?? []).filter((place) => place.note !== saved.note), saved.place];
    await writeAtomic(boardFile, serializeBoard({ ...board, notes }));
  }
  await rm(source, { recursive: true, force: true });
  return { note: saved.note };
}
