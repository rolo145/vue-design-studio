import { isSafePath } from "../../../shared/designTree";
import { BoardFileError, loadBoard } from "../../utils/boards";

export default defineEventHandler(async (event) => {
  const segments = (getRouterParam(event, "path", { decode: true }) ?? "").split("/");
  if (!isSafePath(segments)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid design path." });
  }
  try {
    return await loadBoard(process.cwd(), segments.join("/"));
  } catch (error) {
    if (error instanceof BoardFileError) {
      throw createError({ statusCode: error.statusCode, statusMessage: error.message });
    }
    throw error;
  }
});
