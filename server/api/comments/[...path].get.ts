import { loadComments } from "../../utils/comments";
import { canvasPathParam, withCommentsErrors } from "../../utils/commentsRoute";

export default defineEventHandler(async (event) => {
  const path = canvasPathParam(event);
  return { comments: await withCommentsErrors(() => loadComments(process.cwd(), path)) };
});
