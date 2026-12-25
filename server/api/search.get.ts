import { searchIndex } from "../utils/search";

export default defineEventHandler(() => searchIndex(process.cwd()));
