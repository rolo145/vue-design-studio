import { isSafeName } from "./board";
import { isScreenStatus, type ScreenStatus } from "./screenStatus";

export type RoundMeta = { title?: string; description?: string; sources?: Record<string, string>; status?: Record<string, ScreenStatus> };

export type DesignRound = {
  name: string | null;
  title: string;
  description: string;
  invalid: boolean;
  screens: string[];
  sources: Record<string, string>;
  // When each screen's file last changed, in ms.
  modified: Record<string, number>;
  // Chosen, approved or rejected screens of the round, from round.json.
  status?: Record<string, ScreenStatus>;
  // The round folder's .md files, without the extension: notes for a screen of the same name, or free.
  notes?: string[];
};

export type DesignNode = {
  name: string;
  path: string;
  isCanvas: boolean;
  rounds: DesignRound[];
  notes: string[];
  children: DesignNode[];
  screens: number;
  updatedAt: number;
};

export function isRoundName(name: string): boolean {
  return /^\d{2,}(-.+)?$/.test(name);
}

export function roundNumber(name: string): number {
  return Number.parseInt(name, 10);
}

export function isSafePath(segments: string[]): boolean {
  return segments.length > 0 && segments.every(isSafeName);
}

export function parseRoundMeta(text: string | null): { meta: RoundMeta; invalid: boolean } {
  if (text === null) {
    return { meta: {}, invalid: false };
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { meta: {}, invalid: true };
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return { meta: {}, invalid: true };
  }
  const record = data as Record<string, unknown>;
  const meta: RoundMeta = {};
  if (typeof record.title === "string") {
    meta.title = record.title;
  }
  if (typeof record.description === "string") {
    meta.description = record.description;
  }
  if (typeof record.sources === "object" && record.sources !== null && !Array.isArray(record.sources)) {
    const sources: Record<string, string> = {};
    for (const [key, value] of Object.entries(record.sources)) {
      if (typeof value === "string") {
        sources[key] = value;
      }
    }
    meta.sources = sources;
  }
  if (typeof record.status === "object" && record.status !== null && !Array.isArray(record.status)) {
    const status: Record<string, ScreenStatus> = {};
    for (const [key, value] of Object.entries(record.status)) {
      if (isScreenStatus(value)) {
        status[key] = value;
      }
    }
    meta.status = status;
  }
  return { meta, invalid: false };
}

export function findNode(nodes: DesignNode[], path: string): DesignNode | null {
  for (const node of nodes) {
    if (node.path === path) {
      return node;
    }
    if (path.startsWith(`${node.path}/`)) {
      const found = findNode(node.children, path);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

export function roundLabel(round: DesignRound): string {
  if (round.name === null) {
    return round.title;
  }
  const label = `Round ${roundNumber(round.name)}`;
  return round.title === label ? label : `${label} · ${round.title}`;
}

export type ScreenPosition = {
  index: number;
  total: number;
  prev: string | null;
  next: string | null;
  round: DesignRound | null;
};

// Where a screen sits among all screens of a canvas, round after round, for stepping through them one by one.
export function screenPosition(rounds: DesignRound[], screen: string): ScreenPosition {
  const screens = rounds.flatMap((round) => round.screens);
  const index = screens.indexOf(screen);
  return {
    index,
    total: screens.length,
    prev: index > 0 ? screens[index - 1] ?? null : null,
    next: index >= 0 && index < screens.length - 1 ? screens[index + 1] ?? null : null,
    round: rounds.find((round) => round.screens.includes(screen)) ?? null,
  };
}

// The folder that holds a path; "" for a design at the top level.
export function parentPath(path: string): string {
  const index = path.lastIndexOf("/");
  return index > 0 ? path.slice(0, index) : "";
}

// A round as the list names it: its own title, or "Design 2" when it has none; null for a canvas without rounds.
export function roundName(round: DesignRound): { number: number | null; title: string } {
  if (round.name === null) {
    return { number: null, title: round.title };
  }
  const number = roundNumber(round.name);
  return { number, title: round.title === `Round ${number}` ? `Design ${number}` : round.title };
}
