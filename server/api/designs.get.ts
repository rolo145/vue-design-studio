import { scanDesigns } from "../utils/designs";

export default defineEventHandler(() => scanDesigns(process.cwd()));
