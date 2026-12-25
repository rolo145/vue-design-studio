import { parseBoard, type Board } from "../../../shared/board";
import { isSafePath } from "../../../shared/designTree";
import { BoardFileError, saveBoard } from "../../utils/boards";

export default defineEventHandler(async (event) => {
  const segments = (getRouterParam(event, "path", { decode: true }) ?? "").split("/");
  if (!isSafePath(segments)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid design path." });
  }
  let board: Board;
  try {
    board = parseBoard(JSON.stringify(await readBody(event)));
  } catch {
    throw createError({ statusCode: 400, statusMessage: "Invalid board layout." });
  }
  try {
    await saveBoard(process.cwd(), segments.join("/"), board);
  } catch (error) {
    if (error instanceof BoardFileError) {
      throw createError({ statusCode: error.statusCode, statusMessage: error.message });
    }
    throw error;
  }
  return { ok: true };
});
