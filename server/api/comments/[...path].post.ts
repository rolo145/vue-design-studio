import { parseDraft } from "../../../shared/comments";
import { createComment } from "../../utils/comments";
import { canvasPathParam, withCommentsErrors } from "../../utils/commentsRoute";

export default defineEventHandler(async (event) => {
  const path = canvasPathParam(event);
  const draft = parseDraft(await readBody(event));
  if (!draft) {
    throw createError({ statusCode: 400, statusMessage: "Invalid comment." });
  }
  return { comment: await withCommentsErrors(() => createComment(process.cwd(), path, draft)) };
});
