import { isSafePath } from "../../../shared/designTree";
import { readNote } from "../../utils/boards";

export default defineEventHandler(async (event) => {
  const segments = (getRouterParam(event, "path", { decode: true }) ?? "").split("/");
  if (!isSafePath(segments) || segments.length < 2) {
    throw createError({ statusCode: 400, statusMessage: "Invalid note path." });
  }
  const text = await readNote(process.cwd(), segments.join("/"));
  if (text === null) {
    throw createError({ statusCode: 404, statusMessage: "Note does not exist." });
  }
  return { text };
});
