import { isScreenStatus } from "../../../shared/screenStatus";
import { canvasPathParam } from "../../utils/commentsRoute";
import { StatusError, updateScreenStatus } from "../../utils/screenStatus";

export default defineEventHandler(async (event) => {
  const path = canvasPathParam(event);
  const body = await readBody<{ screen?: unknown; status?: unknown }>(event);
  if (typeof body?.screen !== "string" || (body.status !== null && !isScreenStatus(body.status))) {
    throw createError({ statusCode: 400, statusMessage: "Invalid status update." });
  }
  try {
    await updateScreenStatus(process.cwd(), path, body.screen, body.status);
  } catch (error) {
    if (error instanceof StatusError) {
      throw createError({ statusCode: error.statusCode, statusMessage: error.message });
    }
    throw error;
  }
  return { ok: true };
});
