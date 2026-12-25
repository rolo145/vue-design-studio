import { BoardFileError, writeCanvasNote } from "../../utils/boards";
import { canvasPathParam } from "../../utils/commentsRoute";

// Writes a note's text from the board: { note, text } for one that exists, { screen, text } for a new one.
export default defineEventHandler(async (event) => {
  const canvas = canvasPathParam(event);
  const body = await readBody<{ note?: unknown; screen?: unknown; text?: unknown }>(event);
  const valid = typeof body?.text === "string" && body.text.trim() !== "" &&
    (typeof body.note === "string" || typeof body.screen === "string");
  if (!valid) {
    throw createError({ statusCode: 400, statusMessage: "Invalid note." });
  }
  try {
    return await writeCanvasNote(process.cwd(), canvas, {
      ...(typeof body.note === "string" ? { note: body.note } : { screen: body.screen as string }),
      text: body.text as string,
    });
  } catch (error) {
    if (error instanceof BoardFileError) {
      throw createError({ statusCode: error.statusCode, statusMessage: error.message });
    }
    throw error;
  }
});
