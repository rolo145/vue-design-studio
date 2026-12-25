import type { H3Event } from "h3";
import { isSafePath } from "../../shared/designTree";
import { CommentsFileError } from "./comments";

export function canvasPathParam(event: H3Event): string {
  const segments = (getRouterParam(event, "path", { decode: true }) ?? "").split("/");
  if (!isSafePath(segments)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid design path." });
  }
  return segments.join("/");
}

export async function withCommentsErrors<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof CommentsFileError) {
      throw createError({ statusCode: error.statusCode, statusMessage: error.message });
    }
    throw error;
  }
}
