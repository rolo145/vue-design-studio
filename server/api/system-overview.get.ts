import { systemOverview } from "../utils/overview";

export default defineEventHandler(() => systemOverview(process.cwd()));
