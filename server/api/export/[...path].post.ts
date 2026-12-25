import { access } from "node:fs/promises";
import { join } from "node:path";
import { isSafePath } from "../../../shared/designTree";
import { exportFileName, exportScreen } from "../../utils/exportScreen";

// The screen as one HTML file to download: it opens without the studio.
// A POST, so the same-origin write guard keeps other sites from starting builds.
export default defineEventHandler(async (event) => {
  const path = getRouterParam(event, "path", { decode: true }) ?? "";
  const segments = path.split("/");
  if (!isSafePath(segments) || segments.length < 2) {
    throw createError({ statusCode: 400, statusMessage: "Invalid request." });
  }

  const root = process.cwd();
  const exists = await access(join(root, "designs", `${path}.vue`)).then(() => true, () => false);
  if (!exists) {
    throw createError({ statusCode: 404, statusMessage: "Screen does not exist." });
  }

  let html: string;
  try {
    html = await exportScreen(root, path);
  } catch (error) {
    console.error(`Export of ${path} failed:`, error);
    throw createError({ statusCode: 500, statusMessage: "Export failed." });
  }

  setResponseHeader(event, "Content-Type", "text/html; charset=utf-8");
  const fileName = exportFileName(path);
  const asciiName = fileName.replace(/[^\w.-]/g, "_");
  setResponseHeader(event, "Content-Disposition", `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  return html;
});
