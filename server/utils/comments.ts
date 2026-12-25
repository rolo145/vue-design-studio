import { randomUUID } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { addComment, parseComments, removeComment, serializeComments, setCommentStatus, type Comment, type CommentDraft, type CommentStatus } from "../../shared/comments";
import { findNode, isSafePath } from "../../shared/designTree";
import { scanDesigns } from "./designs";

export class CommentsFileError extends Error {
  constructor(public statusCode: 400 | 404 | 422, message: string) {
    super(message);
  }
}

function commentsFile(root: string, path: string) {
  return join(root, "designs", ...path.split("/"), "comments.json");
}

async function canvasScreens(root: string, path: string): Promise<Set<string>> {
  const node = isSafePath(path.split("/")) ? findNode(await scanDesigns(root), path) : null;
  if (!node) {
    throw new CommentsFileError(404, `Folder ${path} does not exist.`);
  }
  return new Set(node.rounds.flatMap((round) => round.screens));
}

async function read(root: string, path: string): Promise<Comment[]> {
  const text = await readFile(commentsFile(root, path), "utf8").catch(() => null);
  if (text === null) {
    return [];
  }
  try {
    return parseComments(text);
  } catch {
    throw new CommentsFileError(422, `comments.json in folder ${path} is corrupted.`);
  }
}

async function write(root: string, path: string, comments: Comment[]) {
  const target = commentsFile(root, path);
  const temporary = `${target}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporary, serializeComments(comments));
  await rename(temporary, target);
}

export async function loadComments(root: string, path: string): Promise<Comment[]> {
  await canvasScreens(root, path);
  return read(root, path);
}

export async function createComment(root: string, path: string, draft: CommentDraft, now = new Date()): Promise<Comment> {
  const screens = await canvasScreens(root, path);
  if (!screens.has(draft.screen)) {
    throw new CommentsFileError(400, `Screen ${draft.screen} is not on this canvas.`);
  }
  const id = randomUUID().slice(0, 8);
  const next = addComment(await read(root, path), draft, id, now);
  await write(root, path, next);
  return next.find((c) => c.id === id) as Comment;
}

export async function updateCommentStatus(root: string, path: string, id: string, status: CommentStatus): Promise<void> {
  await canvasScreens(root, path);
  const next = setCommentStatus(await read(root, path), id, status);
  if (!next) {
    throw new CommentsFileError(404, "Comment does not exist.");
  }
  await write(root, path, next);
}

export async function deleteComment(root: string, path: string, id: string): Promise<void> {
  await canvasScreens(root, path);
  const next = removeComment(await read(root, path), id);
  if (!next) {
    throw new CommentsFileError(404, "Comment does not exist.");
  }
  await write(root, path, next);
}
