import { systemMenu } from "../utils/system";

export default defineEventHandler(() => systemMenu(process.cwd()));
