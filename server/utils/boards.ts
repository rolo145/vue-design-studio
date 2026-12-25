import { randomUUID } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { canvasNotes, parseBoard, reconcileBoard, serializeBoard, type Board, type NoteRef, type Size } from "../../shared/board";
import { findNode, isSafePath, type DesignNode } from "../../shared/designTree";
import { newNoteId } from "../../shared/noteTitle";
import { scanDesigns } from "./designs";

export class BoardFileError extends Error {
  constructor(public statusCode: 404 | 422, message: string) {
    super(message);
  }
}

function folderPath(root: string, path: string) {
  return join(root, "designs", ...path.split("/"));
}

async function canvasNode(root: string, path: string): Promise<DesignNode> {
  const node = isSafePath(path.split("/")) ? findNode(await scanDesigns(root), path) : null;
  if (!node) {
    throw new BoardFileError(404, `Folder ${path} does not exist.`);
  }
  return node;
}

const noteRefs = (node: DesignNode): NoteRef[] => canvasNotes(node.rounds, node.notes);

async function readBoardText(root: string, path: string): Promise<string | null> {
  return readFile(join(folderPath(root, path), "board.json"), "utf8").catch(() => null);
}

function parseStored(text: string | null, path: string): Board {
  if (text === null) {
    return { frames: [] };
  }
  try {
    return parseBoard(text);
  } catch {
    throw new BoardFileError(422, `board.json in folder ${path} is corrupted.`);
  }
}

async function writeBoardText(root: string, path: string, text: string) {
  const target = join(folderPath(root, path), "board.json");
  const temporary = `${target}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporary, text);
  await rename(temporary, target);
}

export async function loadBoard(root: string, path: string): Promise<Board> {
  const node = await canvasNode(root, path);
  if (node.rounds.length === 0) {
    return { frames: [] };
  }
  const text = await readBoardText(root, path);
  const board = reconcileBoard(parseStored(text, path), node.rounds, noteRefs(node));
  const next = serializeBoard(board);
  if (next !== text) {
    await writeBoardText(root, path, next);
  }
  return parseBoard(next);
}

export async function saveBoard(root: string, path: string, board: Board): Promise<void> {
  const node = await canvasNode(root, path);
  if (node.rounds.length === 0) {
    return;
  }
  // The screen size is changed only by setBoardViewport, so a save of moved frames never undoes it.
  const { viewport } = parseStored(await readBoardText(root, path), path);
  await writeBoardText(root, path, serializeBoard(reconcileBoard({ viewport, frames: board.frames, notes: board.notes }, node.rounds, noteRefs(node))));
}

// Sets the screen size of the canvas; every frame takes it and the frames around move so nothing overlaps.
export async function setBoardViewport(root: string, path: string, size: Size): Promise<void> {
  const node = await canvasNode(root, path);
  const stored = parseStored(await readBoardText(root, path), path);
  await writeBoardText(root, path, serializeBoard(reconcileBoard({ ...stored, viewport: { width: size.width, height: size.height } }, node.rounds, noteRefs(node))));
}

export async function readNote(root: string, path: string): Promise<string | null> {
  const segments = path.split("/");
  if (!isSafePath(segments) || segments.length < 2) {
    return null;
  }
  const name = segments.pop() as string;
  const node = findNode(await scanDesigns(root), segments.join("/"));
  if (!node || !node.notes.includes(name)) {
    return null;
  }
  return readFile(join(folderPath(root, node.path), `${name}.md`), "utf8").catch(() => null);
}

// The text of every note on a canvas, for its cards on the board.
export async function readCanvasNotes(root: string, path: string): Promise<{ id: string; text: string }[]> {
  const node = await canvasNode(root, path);
  const refs = noteRefs(node);
  const texts = await Promise.all(refs.map(async (ref) => ({
    id: ref.id,
    text: await readFile(join(folderPath(root, path), ...`${ref.id}.md`.split("/")), "utf8").catch(() => null),
  })));
  return texts.filter((note): note is { id: string; text: string } => note.text !== null);
}

// The longest note the studio writes, in characters.
export const MAX_NOTE_LENGTH = 100_000;

// Writes the text of a note: an existing one by its id, or a new one for a screen, named by newNoteId.
export async function writeCanvasNote(root: string, path: string, change: { note?: string; screen?: string; text: string }): Promise<{ note: string }> {
  if (change.text.length > MAX_NOTE_LENGTH) {
    throw new BoardFileError(422, "The note is too long.");
  }
  const node = await canvasNode(root, path);
  const refs = noteRefs(node);
  let id: string;
  if (change.note !== undefined) {
    if (!refs.some((ref) => ref.id === change.note)) {
      throw new BoardFileError(404, `Note ${change.note} is not on this canvas.`);
    }
    id = change.note;
  } else if (change.screen !== undefined && node.rounds.some((round) => round.screens.includes(change.screen as string))) {
    id = newNoteId(change.screen, change.text, refs.map((ref) => ref.id).concat(node.notes));
  } else {
    throw new BoardFileError(404, "No such screen on this canvas.");
  }
  const target = join(folderPath(root, path), ...`${id}.md`.split("/"));
  const temporary = `${target}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporary, change.text.endsWith("\n") ? change.text : `${change.text}\n`);
  await rename(temporary, target);
  return { note: id };
}
