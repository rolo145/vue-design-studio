import { randomUUID } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { findNode, isSafePath, type DesignRound } from "../../shared/designTree";
import { withScreenStatus, type ScreenStatus } from "../../shared/screenStatus";
import { scanDesigns } from "./designs";

export class StatusError extends Error {
  constructor(public statusCode: 400 | 404 | 422, message: string) {
    super(message);
  }
}

// Rewrites the round.json of one round of a canvas. A broken file is reported, never overwritten.
async function updateRoundFile(root: string, path: string, pick: (rounds: DesignRound[]) => DesignRound, change: (text: string | null, round: string) => string) {
  const node = isSafePath(path.split("/")) ? findNode(await scanDesigns(root), path) : null;
  if (!node) {
    throw new StatusError(404, `Folder ${path} does not exist.`);
  }
  const round = pick(node.rounds);
  if (round.name === null) {
    throw new StatusError(400, "Screens outside a round have no round.json.");
  }
  const target = join(root, "designs", ...path.split("/"), round.name, "round.json");
  const text = await readFile(target, "utf8").catch(() => null);
  let next: string;
  try {
    next = change(text, round.name);
  } catch {
    throw new StatusError(422, `round.json in ${path}/${round.name} is corrupted.`);
  }
  const temporary = `${target}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporary, next);
  await rename(temporary, target);
}

// Sets or clears a screen's status in its round's round.json.
export async function updateScreenStatus(root: string, path: string, screen: string, status: ScreenStatus | null): Promise<void> {
  await updateRoundFile(root, path, (rounds) => {
    const round = rounds.find((candidate) => candidate.screens.includes(screen));
    if (!round) {
      throw new StatusError(400, `Screen ${screen} is not on this canvas.`);
    }
    return round;
  }, (text, round) => withScreenStatus(text, screen.slice(round.length + 1), status));
}
