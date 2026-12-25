import { basename } from "node:path";
import { listRecentCanvases, listRecentDesigns } from "../utils/overview";

export default defineEventHandler(async () => ({
  project: basename(process.cwd()),
  designs: await listRecentDesigns(process.cwd()),
  recent: await listRecentCanvases(process.cwd()),
}));
