import { updateCommentStatus } from "../../utils/comments";
import { canvasPathParam, withCommentsErrors } from "../../utils/commentsRoute";

export default defineEventHandler(async (event) => {
  const path = canvasPathParam(event);
  const body = await readBody<{ id?: unknown; status?: unknown }>(event);
  if (typeof body?.id !== "string" || (body.status !== "open" && body.status !== "resolved")) {
    throw createError({ statusCode: 400, statusMessage: "Invalid comment update." });
  }
  const { id, status } = body;
  await withCommentsErrors(() => updateCommentStatus(process.cwd(), path, id, status));
  return { ok: true };
});
