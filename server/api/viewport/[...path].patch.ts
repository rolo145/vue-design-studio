import { isFrameSize } from "../../../shared/board";
import { BoardFileError, setBoardViewport } from "../../utils/boards";
import { canvasPathParam } from "../../utils/commentsRoute";

export default defineEventHandler(async (event) => {
  const path = canvasPathParam(event);
  const body = await readBody<{ width?: unknown; height?: unknown }>(event);
  const size = { width: body?.width, height: body?.height };
  if (!isFrameSize(size)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid screen size." });
  }
  try {
    await setBoardViewport(process.cwd(), path, size);
  } catch (error) {
    if (error instanceof BoardFileError) {
      throw createError({ statusCode: error.statusCode, statusMessage: error.message });
    }
    throw error;
  }
  return { ok: true };
});
