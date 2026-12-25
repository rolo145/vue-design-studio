import { canvasPathParam } from "../../utils/commentsRoute";
import { restoreScreen, TrashError } from "../../utils/trash";

// Brings a deleted screen back from the canvas's trash: { restore: <trash entry> }.
export default defineEventHandler(async (event) => {
  const canvas = canvasPathParam(event);
  const body = await readBody<{ restore?: unknown }>(event);
  if (typeof body?.restore !== "string") {
    throw createError({ statusCode: 400, statusMessage: "Invalid trash entry." });
  }
  try {
    return await restoreScreen(process.cwd(), canvas, body.restore);
  } catch (error) {
    if (error instanceof TrashError) {
      throw createError({ statusCode: error.statusCode, statusMessage: error.message });
    }
    throw error;
  }
});
