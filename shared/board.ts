export type Rect = { x: number; y: number; width: number; height: number };
export type Frame = Rect & { screen: string };
// Where a note's card stands on the board. `note` is its .md file in the canvas without the extension:
// "brief" (canvas folder) or "02/b-wide" (round folder). `width` and `height` are there once the designer
// resized the card; without them it has the size of noteSize.
export type NotePlace = { note: string; x: number; y: number; width?: number; height?: number };

// The smallest a note's card can be made, in board pixels.
export const MIN_NOTE_SIZE: Size = { width: 400, height: 300 };
// viewport is the screen size of every frame on the canvas, 1440 × 900 when it is missing.
export type Board = { viewport?: Size; frames: Frame[]; notes?: NotePlace[] };

export const DEFAULT_FRAME_WIDTH = 1440;
export const DEFAULT_FRAME_HEIGHT = 900;
export const FRAME_GAP = 80;

export type Size = { width: number; height: number };

// Screen sizes a frame can take. Designs are desktop only.
export const FRAME_SIZES: { label: string; width: number; height: number }[] = [
  { label: "Small laptop", width: 1280, height: 800 },
  { label: "Laptop", width: 1440, height: 900 },
  { label: "Full HD", width: 1920, height: 1080 },
  { label: "QHD", width: 2560, height: 1440 },
];

// The menu of sizes: the presets, plus the designer's own monitor when it is not one of them.
export function sizeChoices(monitor: Size | null): { label: string; width: number; height: number }[] {
  const own = monitor && isFrameSize(monitor) ? monitor : null;
  const choices = FRAME_SIZES.map((size) => (
    own && own.width === size.width && own.height === size.height ? { ...size, label: "Your monitor" } : size
  ));
  if (own && !FRAME_SIZES.some((size) => size.width === own.width && size.height === own.height)) {
    choices.push({ label: "Your monitor", width: own.width, height: own.height });
    choices.sort((a, b) => a.width - b.width || a.height - b.height);
  }
  return choices;
}

export function isFrameSize(value: unknown): value is Size {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { width, height } = value as Record<string, unknown>;
  return Number.isInteger(width) && Number.isInteger(height) &&
    (width as number) >= 320 && (width as number) <= 3840 && (height as number) >= 320 && (height as number) <= 2160;
}

export function isSafeName(name: string): boolean {
  return name !== "" && !/^[._]/.test(name) && !/[/\\]/.test(name);
}

export const ROUND_GAP = 200;
// A round's row wraps after this many frames, so a round stays about one screen wide.
export const ROW_SIZE = 4;

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width + FRAME_GAP && b.x < a.x + a.width + FRAME_GAP &&
    a.y < b.y + b.height + FRAME_GAP && b.y < a.y + a.height + FRAME_GAP;
}

// Moves a spot right of every frame beside it, so a new frame never lands on another one.
function clearOf(frames: Frame[], spot: Rect): Rect {
  const beside = frames.filter((frame) => spot.y < frame.y + frame.height + FRAME_GAP && frame.y < spot.y + spot.height + FRAME_GAP);
  if (!beside.some((frame) => overlaps(frame, spot))) {
    return spot;
  }
  return { ...spot, x: Math.max(...beside.map((frame) => frame.x + frame.width)) + FRAME_GAP };
}

// Under its source, below the variants already there. Null when that spot is taken by something else.
function belowSource(frames: Frame[], source: Frame, sources: Record<string, string>, size: Rect): Rect | null {
  let spot = { ...size, x: source.x, y: source.y + source.height + FRAME_GAP };
  for (;;) {
    const blocker = frames.find((frame) => overlaps(frame, spot));
    if (!blocker) {
      return spot;
    }
    if (sources[blocker.screen] !== source.screen) {
      return null;
    }
    spot = { ...spot, y: blocker.y + blocker.height + FRAME_GAP };
  }
}

// The next spot in a round's rows: right of the last row, or a new row once it holds ROW_SIZE frames.
function nextInRound(frames: Frame[], round: Frame[], variants: Frame[], size: Rect): Rect {
  if (round.length === 0) {
    if (frames.length === 0) {
      return { ...size, x: 0, y: 0 };
    }
    return { ...size, x: Math.min(...frames.map((frame) => frame.x)), y: Math.max(...frames.map((frame) => frame.y + frame.height)) + ROUND_GAP };
  }
  const lastY = Math.max(...round.map((frame) => frame.y));
  const lastRow = round.filter((frame) => frame.y === lastY);
  if (lastRow.length < ROW_SIZE) {
    return clearOf(frames, { ...size, x: Math.max(...lastRow.map((frame) => frame.x + frame.width)) + FRAME_GAP, y: lastY });
  }
  const below = { ...size, x: Math.min(...round.map((frame) => frame.x)), y: Math.max(...[...round, ...variants].map((frame) => frame.y + frame.height)) + FRAME_GAP };
  return frames.some((frame) => overlaps(frame, below)) ?
    clearOf(frames, { ...size, x: Math.max(...lastRow.map((frame) => frame.x + frame.width)) + FRAME_GAP, y: lastY }) :
    below;
}

// Adds frames for new screens and drops frames of removed ones. Existing frames move only to make room
// when the canvas size changes. A variant whose source is in the same round goes under that source;
// other screens fill their round's rows. Every frame has the canvas size: the board's viewport, else 1440 × 900.
export function reconcileBoard(board: Board, rounds: { screens: string[]; sources?: Record<string, string> }[], noteRefs: NoteRef[] = []): Board {
  const existing = new Set(rounds.flatMap((round) => round.screens));
  const { width, height } = board.viewport ?? { width: DEFAULT_FRAME_WIDTH, height: DEFAULT_FRAME_HEIGHT };
  let frames = board.frames.filter((frame) => existing.has(frame.screen));
  const wrong = frames.filter((frame) => frame.width !== width || frame.height !== height);
  if (wrong.length > 0) {
    frames = resizeFrames(frames, wrong.map((frame) => frame.screen), { width, height });
  }

  for (const round of rounds) {
    const members = new Set(round.screens);
    const sources = Object.fromEntries(Object.entries(round.sources ?? {}).filter(([screen, source]) => members.has(screen) && members.has(source)));
    const byScreen = () => new Map(frames.map((frame) => [frame.screen, frame]));
    let waiting = round.screens.filter((screen) => !frames.some((frame) => frame.screen === screen));
    while (waiting.length > 0) {
      const placed = byScreen();
      // A variant waits for its source; when sources point at each other, the first one goes anyway.
      const screen = waiting.find((candidate) => !sources[candidate] || placed.has(sources[candidate]!) || !waiting.includes(sources[candidate]!)) ?? waiting[0]!;
      const source = sources[screen] ? placed.get(sources[screen]!) : undefined;
      const inRound = frames.filter((frame) => members.has(frame.screen));
      const primaries = inRound.filter((frame) => !sources[frame.screen]);
      const rows = primaries.length > 0 ? primaries : inRound;
      const size = { x: 0, y: 0, width, height };
      const spot = (source && belowSource(frames, source, sources, size)) || nextInRound(frames, rows, inRound, size);
      frames.push({ screen, ...spot });
      waiting = waiting.filter((candidate) => candidate !== screen);
    }
  }
  const placed = placeNotes(frames, board.notes ?? [], noteRefs, { width, height });
  const notes = placed.notes.length > 0 ? { notes: placed.notes } : {};
  return board.viewport ? { viewport: board.viewport, frames: placed.frames, ...notes } : { frames: placed.frames, ...notes };
}

// Gives frames a new size. Frames right of a resized one in its row move by the change in width,
// and rows below move by the change in that row's height, so nothing overlaps and gaps stay as they were.
export function resizeFrames(frames: Frame[], screens: string[], size: Size): Frame[] {
  const targets = new Set(screens);
  const rows = new Map<number, Frame[]>();
  for (const frame of frames) {
    rows.set(frame.y, [...(rows.get(frame.y) ?? []), frame]);
  }
  const shiftX = new Map<string, number>();
  const shiftY = new Map<string, number>();
  for (const [y, row] of rows) {
    const resized = row.filter((frame) => targets.has(frame.screen));
    if (resized.length === 0) {
      continue;
    }
    for (const frame of resized) {
      for (const other of row) {
        if (other.x > frame.x) {
          shiftX.set(other.screen, (shiftX.get(other.screen) ?? 0) + size.width - frame.width);
        }
      }
    }
    const before = Math.max(...row.map((frame) => frame.height));
    const after = Math.max(...row.map((frame) => targets.has(frame.screen) ? size.height : frame.height));
    for (const frame of frames) {
      if (frame.y > y) {
        shiftY.set(frame.screen, (shiftY.get(frame.screen) ?? 0) + after - before);
      }
    }
  }
  return frames.map((frame) => ({
    ...frame,
    ...(targets.has(frame.screen) ? size : {}),
    x: frame.x + (shiftX.get(frame.screen) ?? 0),
    y: frame.y + (shiftY.get(frame.screen) ?? 0),
  }));
}

// A note on a canvas: a .md file in the canvas folder or in a round folder. It belongs to a screen when it is
// named like one (02/b-wide.md beside 02/b-wide.vue), or like one followed by a dot and a name of its own
// (02/b-wide.why.md, 02/b-wide.states.md): a screen can have several. Otherwise it is free, for its round or
// the whole canvas.
export type NoteRef = { id: string; screen: string | null; round: string | null };

// A note's card is as tall as a frame and a bit narrower.
export const NOTE_WIDTH_RATIO = 0.8;

export function noteSize(frame: Size): Size {
  return { width: Math.round(frame.width * NOTE_WIDTH_RATIO), height: frame.height };
}

// The canvas's log is the story of the design, read from the list on the left, not a card on the board.
const LOG_NOTE = "log";

// The notes of a canvas from its own .md files and those in its rounds' folders.
export function noteScreen(id: string, screens: string[]): string | null {
  const matches = screens.filter((screen) => id === screen || id.startsWith(`${screen}.`));
  return matches.sort((a, b) => b.length - a.length)[0] ?? null;
}

export function canvasNotes(rounds: { name: string | null; screens: string[]; notes?: string[] }[], own: string[]): NoteRef[] {
  const flat = rounds.find((round) => round.name === null)?.screens ?? [];
  const refs: NoteRef[] = own.filter((id) => id !== LOG_NOTE).map((id) => ({ id, screen: noteScreen(id, flat), round: null }));
  for (const round of rounds) {
    if (round.name === null) {
      continue;
    }
    for (const file of round.notes ?? []) {
      const id = `${round.name}/${file}`;
      refs.push({ id, screen: noteScreen(id, round.screens), round: round.name });
    }
  }
  return refs;
}

// Keeps the places of notes that still exist and places new ones. A screen's note goes right of its frame,
// and what stands right of the frame in its row moves over to make room; a free note goes left of the first
// row of its round, or of the canvas.
export function placeNotes(frames: Frame[], places: NotePlace[], refs: NoteRef[], size: Size): { frames: Frame[]; notes: NotePlace[] } {
  const ids = new Set(refs.map((ref) => ref.id));
  const { width, height } = noteSize(size);
  let placedFrames = [...frames];
  let notes = places.filter((place) => ids.has(place.note));
  const rect = (place: { x: number; y: number; width?: number; height?: number }): Rect =>
    ({ x: place.x, y: place.y, width: place.width ?? width, height: place.height ?? height });
  const taken = (spot: Rect) => [...placedFrames, ...notes.map(rect)].some((other) => overlaps(other, spot));

  for (const ref of refs) {
    if (notes.some((place) => place.note === ref.id)) {
      continue;
    }
    const frame = ref.screen ? placedFrames.find((candidate) => candidate.screen === ref.screen) : undefined;
    // Another note of the same screen already stands: this one goes under it, in its column.
    const siblings = frame ? notes.filter((place) => refs.find((other) => other.id === place.note)?.screen === ref.screen) : [];
    if (frame && siblings.length > 0) {
      const column = siblings.reduce((lowest, place) => (place.y > lowest.y ? place : lowest));
      const spot = { x: column.x, y: column.y + rect(column).height + FRAME_GAP };
      while (taken(rect(spot))) {
        spot.y += height + FRAME_GAP;
      }
      notes.push({ note: ref.id, ...spot });
      continue;
    }
    if (frame) {
      const spot = { x: frame.x + frame.width + FRAME_GAP, y: frame.y };
      if (taken(rect(spot))) {
        const shift = width + FRAME_GAP;
        const moves = (item: { x: number; y: number }) => item.y === frame.y && item.x > frame.x;
        placedFrames = placedFrames.map((other) => (moves(other) ? { ...other, x: other.x + shift } : other));
        notes = notes.map((other) => (moves(other) ? { ...other, x: other.x + shift } : other));
      }
      notes.push({ note: ref.id, ...spot });
      continue;
    }
    const prefix = ref.round ? `${ref.round}/` : null;
    const group = prefix ? placedFrames.filter((candidate) => candidate.screen.startsWith(prefix)) : placedFrames;
    const anchor = group.length > 0 ? group : placedFrames;
    const top = anchor.length > 0 ? Math.min(...anchor.map((item) => item.y)) : 0;
    const left = anchor.length > 0 ? Math.min(...anchor.filter((item) => item.y === top).map((item) => item.x)) : 0;
    const spot = { x: left - width - FRAME_GAP, y: top };
    while (taken(rect(spot))) {
      spot.x -= width + FRAME_GAP;
    }
    notes.push({ note: ref.id, ...spot });
  }
  return { frames: placedFrames, notes };
}

// Where a note's card lands while it is dragged: near a line, it snaps to it. Its top snaps to the top of frames and
// cards (one row, headers in line) and under them; its left side snaps to their left side and right of them (one
// column). `guides` are the lines it snapped to, for the board to draw.
export type Snapped = { x: number; y: number; guides: { x: number | null; y: number | null } };

export function snapNote(raw: { x: number; y: number }, size: Size, frames: Rect[], notes: Rect[], threshold: number): Snapped {
  const items = [...frames, ...notes];
  const xs = items.flatMap((item) => [item.x, item.x + item.width + FRAME_GAP, item.x - FRAME_GAP - size.width]);
  const ys = items.flatMap((item) => [item.y, item.y + item.height + FRAME_GAP]);
  const nearest = (value: number, candidates: number[]) => {
    let best: number | null = null;
    for (const candidate of candidates) {
      if (Math.abs(candidate - value) <= threshold && (best === null || Math.abs(candidate - value) < Math.abs(best - value))) {
        best = candidate;
      }
    }
    return best;
  };
  const x = nearest(raw.x, xs);
  const y = nearest(raw.y, ys);
  return { x: x ?? raw.x, y: y ?? raw.y, guides: { x, y } };
}

export function serializeBoard(board: Board): string {
  const frames = [...board.frames]
    .sort((a, b) => a.screen.localeCompare(b.screen))
    .map((frame) => ({
      height: Math.round(frame.height),
      screen: frame.screen,
      width: Math.round(frame.width),
      x: Math.round(frame.x),
      y: Math.round(frame.y),
    }));
  const viewport = board.viewport ? { viewport: { width: board.viewport.width, height: board.viewport.height } } : {};
  const notes = [...board.notes ?? []]
    .sort((a, b) => a.note.localeCompare(b.note))
    .map((place) => ({
      note: place.note,
      x: Math.round(place.x),
      y: Math.round(place.y),
      ...(place.width && place.height ? { width: Math.round(place.width), height: Math.round(place.height) } : {}),
    }));
  return `${JSON.stringify({ ...viewport, frames, ...(notes.length > 0 ? { notes } : {}) }, null, 2)}\n`;
}

function isFrame(value: unknown): value is Frame {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const frame = value as Record<string, unknown>;
  return typeof frame.screen === "string" &&
    Number.isFinite(frame.x) &&
    Number.isFinite(frame.y) &&
    Number.isFinite(frame.width) && (frame.width as number) > 0 &&
    Number.isFinite(frame.height) && (frame.height as number) > 0;
}

function isNotePlace(value: unknown): value is NotePlace {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const place = value as Record<string, unknown>;
  const size = (side: unknown) => side === undefined || (Number.isFinite(side) && (side as number) > 0);
  return typeof place.note === "string" && place.note !== "" && Number.isFinite(place.x) && Number.isFinite(place.y) &&
    size(place.width) && size(place.height);
}

export function parseBoard(text: string): Board {
  const data = JSON.parse(text) as { viewport?: unknown; frames?: unknown; notes?: unknown } | null;
  if (!data || !Array.isArray(data.frames) || !data.frames.every(isFrame)) {
    throw new Error("Invalid board.json content.");
  }
  if (data.notes !== undefined && (!Array.isArray(data.notes) || !data.notes.every(isNotePlace))) {
    throw new Error("Invalid board.json content.");
  }
  const notes = Array.isArray(data.notes) && data.notes.length > 0 ?
    {
      notes: (data.notes as NotePlace[]).map((place) => ({
        note: place.note,
        x: place.x,
        y: place.y,
        ...(place.width && place.height ? { width: place.width, height: place.height } : {}),
      })),
    } :
    {};
  return isFrameSize(data.viewport) ?
    { viewport: { width: data.viewport.width, height: data.viewport.height }, frames: data.frames, ...notes } :
    { frames: data.frames, ...notes };
}

export function shouldApplyRemote(state: { dragging: boolean; saving: boolean; localText: string; remoteText: string }): boolean {
  return !state.dragging && !state.saving && state.localText !== state.remoteText;
}

export function roundLabelPosition(frames: Frame[]): { x: number; y: number } | null {
  if (frames.length === 0) {
    return null;
  }
  const y = Math.min(...frames.map((frame) => frame.y));
  const x = Math.min(...frames.filter((frame) => frame.y === y).map((frame) => frame.x));
  return { x, y };
}
