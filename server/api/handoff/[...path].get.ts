import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { findNode, isSafePath, type DesignNode } from "../../../shared/designTree";
import { buildHandoffText, findUsedComponents, isLocalOrigin } from "../../../shared/handoff";
import { scanDesigns } from "../../utils/designs";

function findCanvas(nodes: DesignNode[], segments: string[]): DesignNode | null {
  for (let length = segments.length - 1; length > 0; length--) {
    const node = findNode(nodes, segments.slice(0, length).join("/"));
    if (node?.isCanvas) {
      return node;
    }
  }
  return null;
}

export default defineEventHandler(async (event) => {
  const path = getRouterParam(event, "path", { decode: true }) ?? "";
  const segments = path.split("/");
  const origin = String(getQuery(event).origin ?? "");
  if (!isSafePath(segments) || segments.length < 2 || !isLocalOrigin(origin)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid request." });
  }

  const root = process.cwd();
  const filePath = join(root, "designs", `${path}.vue`);
  const source = await readFile(filePath, "utf8").catch(() => null);
  if (source === null) {
    throw createError({ statusCode: 404, statusMessage: "Screen does not exist." });
  }

  const canvas = findCanvas(await scanDesigns(root), segments);
  const frameId = canvas ? segments.slice(canvas.path.split("/").length).join("/") : "";
  const basedOn = canvas?.rounds.map((round) => round.sources[frameId]).find((value) => value !== undefined);

  const files = await readdir(join(root, "system/components"), { recursive: true }).catch(() => []);
  const available = files.filter((file) => file.endsWith(".vue")).map((file) => basename(file, ".vue"));

  return {
    text: buildHandoffText({
      path,
      filePath,
      components: findUsedComponents(source, available),
      // system/guides/RULES.md; a project not moved yet keeps it directly in system/.
      rulesPath: existsSync(join(root, "system/guides/RULES.md")) ? join(root, "system/guides/RULES.md") : join(root, "system/RULES.md"),
      origin,
      basedOn,
    }),
  };
});
