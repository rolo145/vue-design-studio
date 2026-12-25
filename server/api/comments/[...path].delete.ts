import { deleteComment } from "../../utils/comments";
import { canvasPathParam, withCommentsErrors } from "../../utils/commentsRoute";

export default defineEventHandler(async (event) => {
  const path = canvasPathParam(event);
  const id = getQuery(event).id;
  if (typeof id !== "string" || id === "") {
    throw createError({ statusCode: 400, statusMessage: "Missing comment id." });
  }
  await withCommentsErrors(() => deleteComment(process.cwd(), path, id));
  return { ok: true };
});
