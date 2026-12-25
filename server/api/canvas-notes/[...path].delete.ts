import { canvasPathParam } from "../../utils/commentsRoute";
import { deleteNote, TrashError } from "../../utils/trash";

// Deletes a note of a canvas into the canvas's trash; the answer names the trash entry for Undo.
export default defineEventHandler(async (event) => {
  const canvas = canvasPathParam(event);
  const body = await readBody<{ note?: unknown }>(event);
  if (typeof body?.note !== "string" || body.note === "") {
    throw createError({ statusCode: 400, statusMessage: "Invalid note." });
  }
  try {
    return await deleteNote(process.cwd(), canvas, body.note);
  } catch (error) {
    if (error instanceof TrashError) {
      throw createError({ statusCode: error.statusCode, statusMessage: error.message });
    }
    throw error;
  }
});
