import { isSafePath } from "../../../shared/designTree";
import { BoardFileError, readCanvasNotes } from "../../utils/boards";

// The text of every note on a canvas (its .md files and those in its rounds), for the cards on its board.
export default defineEventHandler(async (event) => {
  const segments = (getRouterParam(event, "path", { decode: true }) ?? "").split("/");
  if (!isSafePath(segments)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid design path." });
  }
  try {
    return { notes: await readCanvasNotes(process.cwd(), segments.join("/")) };
  } catch (error) {
    if (error instanceof BoardFileError) {
      throw createError({ statusCode: error.statusCode, statusMessage: error.message });
    }
    throw error;
  }
});
