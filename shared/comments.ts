// Comments the designer leaves on frames. Stored per canvas in designs/<canvas>/comments.json,
// read and resolved by the agent as well as the studio.

export type CommentStatus = "open" | "resolved";

export type Comment = {
  id: string;
  // Screen id inside the canvas, e.g. "01/a-list".
  screen: string;
  // Position on the screen's page, in pixels from its top-left corner with the page scrolled to the top.
  x: number;
  y: number;
  // The screen's state the comment was left in (defineOptions({ states })); none means its first state.
  state?: string;
  text: string;
  status: CommentStatus;
  createdAt: string;
  // The agent's answer: what it changed, or why it did not.
  reply?: string;
};

export type CommentDraft = Pick<Comment, "screen" | "x" | "y" | "text" | "state">;

export const MAX_STATE_LENGTH = 200;

export const MAX_COMMENT_LENGTH = 2000;

function isComment(value: unknown): value is Comment {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const c = value as Record<string, unknown>;
  return typeof c.id === "string" && c.id !== "" &&
    typeof c.screen === "string" && c.screen !== "" &&
    Number.isFinite(c.x) && Number.isFinite(c.y) &&
    (c.state === undefined || typeof c.state === "string") &&
    typeof c.text === "string" &&
    (c.status === "open" || c.status === "resolved") &&
    typeof c.createdAt === "string" &&
    (c.reply === undefined || typeof c.reply === "string");
}

export function parseComments(text: string): Comment[] {
  const data = JSON.parse(text) as { comments?: unknown } | null;
  if (!data || !Array.isArray(data.comments) || !data.comments.every(isComment)) {
    throw new Error("Invalid comments.json content.");
  }
  return data.comments;
}

export function serializeComments(comments: Comment[]): string {
  const ordered = [...comments]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
    .map((c) => ({
      id: c.id,
      screen: c.screen,
      x: Math.round(c.x),
      y: Math.round(c.y),
      ...(c.state ? { state: c.state } : {}),
      text: c.text,
      status: c.status,
      createdAt: c.createdAt,
      ...(c.reply ? { reply: c.reply } : {}),
    }));
  return `${JSON.stringify({ comments: ordered }, null, 2)}\n`;
}

export function parseDraft(value: unknown): CommentDraft | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const d = value as Record<string, unknown>;
  if (typeof d.screen !== "string" || !Number.isFinite(d.x) || !Number.isFinite(d.y) || typeof d.text !== "string") {
    return null;
  }
  const text = d.text.trim();
  if (text === "" || text.length > MAX_COMMENT_LENGTH || (d.x as number) < 0 || (d.y as number) < 0) {
    return null;
  }
  if (d.state !== undefined && (typeof d.state !== "string" || d.state === "" || d.state.length > MAX_STATE_LENGTH)) {
    return null;
  }
  return { screen: d.screen, x: d.x as number, y: d.y as number, ...(d.state ? { state: d.state } : {}), text };
}

export function addComment(comments: Comment[], draft: CommentDraft, id: string, now: Date): Comment[] {
  return [...comments, { id, ...draft, status: "open", createdAt: now.toISOString() }];
}

export function setCommentStatus(comments: Comment[], id: string, status: CommentStatus): Comment[] | null {
  if (!comments.some((c) => c.id === id)) {
    return null;
  }
  return comments.map((c) => c.id === id ? { ...c, status } : c);
}

export function removeComment(comments: Comment[], id: string): Comment[] | null {
  const next = comments.filter((c) => c.id !== id);
  return next.length === comments.length ? null : next;
}

// Pins are numbered by age across the whole canvas, so a number keeps meaning the same comment.
export function numberComments(comments: Comment[]): Map<string, number> {
  const ordered = [...comments].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  return new Map(ordered.map((c, index) => [c.id, index + 1]));
}

// Whether a comment belongs to the state a screen shows. A comment without a state was left in the first one.
export function commentInState(comment: Pick<Comment, "state">, states: string[], current: string | null): boolean {
  if (states.length < 2 || current === null) {
    return true;
  }
  return (comment.state && states.includes(comment.state) ? comment.state : states[0]) === current;
}
