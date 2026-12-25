import { encodePath } from "../../shared/paths";
import { isSafeName } from "../../shared/board";

export { isSafeName };

const SCREEN_PATH = /designs\/(.+)\.vue$/;

export function parseScreenPath(path: string): string | null {
  const match = SCREEN_PATH.exec(path);
  if (!match) {
    return null;
  }
  const screenPath = match[1] as string;
  return screenPath.split("/").every(isSafeName) ? screenPath : null;
}

export { encodePath };
