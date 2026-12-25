import { canvasPathParam } from "../../utils/commentsRoute";
import { deleteScreen, TrashError } from "../../utils/trash";

// Deletes a screen of a canvas into the canvas's trash; the answer names the trash entry for Undo.
export default defineEventHandler(async (event) => {
  const canvas = canvasPathParam(event);
  const body = await readBody<{ screen?: unknown }>(event);
  if (typeof body?.screen !== "string" || body.screen === "") {
    throw createError({ statusCode: 400, statusMessage: "Invalid screen." });
  }
  try {
    return await deleteScreen(process.cwd(), canvas, body.screen);
  } catch (error) {
    if (error instanceof TrashError) {
      throw createError({ statusCode: error.statusCode, statusMessage: error.message });
    }
    throw error;
  }
});
