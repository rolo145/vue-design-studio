import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { commentInState, numberComments, parseComments, parseDraft, serializeComments, type Comment } from "../shared/comments";
import { createComment, deleteComment, loadComments, updateCommentStatus } from "../server/utils/comments";

let root: string;
const file = () => join(root, "designs/sample/comments.json");
const draft = { screen: "01/a-list", x: 120, y: 48, text: "Button is too loud" };

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
  await mkdir(join(root, "designs/sample/01"), { recursive: true });
  await writeFile(join(root, "designs/sample/01/a-list.vue"), "");
});

describe("comments on a canvas", () => {
  it("start empty without a file", async () => {
    expect(await loadComments(root, "sample")).toEqual([]);
  });

  it("add an open comment and store it in comments.json", async () => {
    const comment = await createComment(root, "sample", draft, new Date("2026-11-09T10:00:00Z"));
    expect(comment).toMatchObject({ ...draft, status: "open", createdAt: "2026-11-09T10:00:00.000Z" });
    expect(JSON.parse(await readFile(file(), "utf8")).comments).toHaveLength(1);
  });

  it("refuse a comment on a screen that is not on the canvas", async () => {
    await expect(createComment(root, "sample", { ...draft, screen: "01/missing" })).rejects.toMatchObject({ statusCode: 400 });
  });

  it("resolve, reopen and delete a comment", async () => {
    const { id } = await createComment(root, "sample", draft);
    await updateCommentStatus(root, "sample", id, "resolved");
    expect((await loadComments(root, "sample"))[0]?.status).toBe("resolved");
    await updateCommentStatus(root, "sample", id, "open");
    expect((await loadComments(root, "sample"))[0]?.status).toBe("open");
    await deleteComment(root, "sample", id);
    expect(await loadComments(root, "sample")).toEqual([]);
  });

  it("keep the agent's reply when the studio changes the status", async () => {
    const { id } = await createComment(root, "sample", draft);
    const stored = JSON.parse(await readFile(file(), "utf8"));
    stored.comments[0].reply = "Changed it to outline.";
    await writeFile(file(), JSON.stringify(stored));
    await updateCommentStatus(root, "sample", id, "resolved");
    expect((await loadComments(root, "sample"))[0]?.reply).toBe("Changed it to outline.");
  });

  it("fail with 404 for an unknown comment or folder", async () => {
    await expect(updateCommentStatus(root, "sample", "nope", "resolved")).rejects.toMatchObject({ statusCode: 404 });
    await expect(loadComments(root, "missing")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("fail with 422 on a broken file and leave it untouched", async () => {
    await writeFile(file(), "{broken");
    await expect(createComment(root, "sample", draft)).rejects.toMatchObject({ statusCode: 422 });
    expect(await readFile(file(), "utf8")).toBe("{broken");
  });
});

describe("parseDraft", () => {
  it("trims the text and rejects empty or misplaced comments", () => {
    expect(parseDraft({ ...draft, text: "  hi " })).toEqual({ ...draft, text: "hi" });
    expect(parseDraft({ ...draft, text: "   " })).toBeNull();
    expect(parseDraft({ ...draft, x: -1 })).toBeNull();
    expect(parseDraft({ screen: "01/a-list" })).toBeNull();
  });

  it("keeps the state the comment was left in", () => {
    expect(parseDraft({ ...draft, state: "Install failed" })).toEqual({ ...draft, state: "Install failed" });
    expect(parseDraft({ ...draft, state: "" })).toBeNull();
    expect(parseDraft({ ...draft, state: 3 })).toBeNull();
  });
});

describe("comment states", () => {
  const states = ["Default", "Error"];

  it("shows a comment only in its state, one without a state in the first", () => {
    expect(commentInState({ state: "Error" }, states, "Error")).toBeTruthy();
    expect(commentInState({ state: "Error" }, states, "Default")).toBeFalsy();
    expect(commentInState({}, states, "Default")).toBeTruthy();
    expect(commentInState({}, states, "Error")).toBeFalsy();
    expect(commentInState({ state: "Renamed" }, states, "Default")).toBeTruthy();
    expect(commentInState({ state: "Error" }, [], null)).toBeTruthy();
  });

  it("writes the state into comments.json and reads it back", () => {
    const comment: Comment = { id: "a", screen: "01/a", x: 1, y: 2, state: "Error", text: "t", status: "open", createdAt: "2026-12-09T00:00:00.000Z" };
    expect(parseComments(serializeComments([comment]))).toEqual([comment]);
  });
});

describe("numberComments", () => {
  it("numbers comments by age", () => {
    const base = { screen: "s", x: 0, y: 0, text: "", status: "open" } as const;
    const comments: Comment[] = [
      { ...base, id: "b", createdAt: "2026-11-09T11:00:00Z" },
      { ...base, id: "a", createdAt: "2026-11-09T10:00:00Z" },
    ];
    expect(Object.fromEntries(numberComments(comments))).toEqual({ a: 1, b: 2 });
    expect(JSON.parse(serializeComments(comments)).comments.map((c: Comment) => c.id)).toEqual(["a", "b"]);
  });
});
