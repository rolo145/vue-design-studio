import { parseBoard, serializeBoard, shouldApplyRemote, type Board, type Frame, type NotePlace, type Size } from "../../shared/board";
import { createMoveHistory, type FrameMove } from "../../shared/boardHistory";

const POLL_INTERVAL_MS = 2000;
const SAVE_DELAY_MS = 300;
// A note's moves share the history with frames under this prefix.
const NOTE_KEY = "note:";

function errorMessage(error: unknown): string {
  const status = (error as { statusCode?: number }).statusCode;
  if (status === 422) {
    return "board.json is corrupted. Fix it and the board will recover on its own.";
  }
  if (status === 404 || status === 400) {
    return "This folder does not exist.";
  }
  return "Could not load the board layout.";
}

export function useBoard(path: Ref<string>) {
  const frames = ref<Frame[]>([]);
  // Where each note's card stands; a screen's note moves with its frame.
  const notes = ref<NotePlace[]>([]);
  // The screen size of every frame on the canvas; null is the default 1440 × 900.
  const viewport = ref<Size | null>(null);
  const error = ref<string | null>(null);
  const loaded = ref(false);

  let localText = "";
  let dragging = false;
  let saving = false;
  // A response to a request started before the latest local change is stale.
  let revision = 0;
  let pendingSave: { timer: ReturnType<typeof setTimeout>; run: () => Promise<void> } | null = null;
  const history = createMoveHistory();
  let moveStart: FrameMove["from"] & { screen: string } | null = null;

  async function refresh() {
    const startedFor = path.value;
    const startedAt = revision;
    try {
      const board = await $fetch<Board>(`/api/boards/${encodePath(startedFor)}`);
      if (startedFor !== path.value || startedAt !== revision) {
        return;
      }
      error.value = null;
      loaded.value = true;
      const remoteText = serializeBoard(board);
      if (shouldApplyRemote({ dragging, saving, localText, remoteText })) {
        localText = remoteText;
        const parsed = parseBoard(remoteText);
        frames.value = parsed.frames;
        notes.value = parsed.notes ?? [];
        viewport.value = parsed.viewport ?? null;
      }
    } catch (failure) {
      if (startedFor === path.value) {
        loaded.value = true;
        error.value = errorMessage(failure);
      }
    }
  }

  // Puts a frame at x, y; its note moves along by as much.
  function setFrame(screen: string, x: number, y: number) {
    const frame = frames.value.find((item) => item.screen === screen);
    if (!frame) {
      return;
    }
    const dx = x - frame.x;
    const dy = y - frame.y;
    frames.value = frames.value.map((item) => item.screen === screen ? { ...item, x, y } : item);
    // The screen's notes: <screen>.md and <screen>.<name>.md.
    const own = (note: string) => note === screen || note.startsWith(`${screen}.`);
    notes.value = notes.value.map((spot) => own(spot.note) ? { ...spot, x: spot.x + dx, y: spot.y + dy } : spot);
  }

  function setNote(id: string, x: number, y: number) {
    notes.value = notes.value.map((spot) => spot.note === id ? { ...spot, x, y } : spot);
  }

  function startMove(key: string) {
    if (dragging) {
      return;
    }
    const item = key.startsWith(NOTE_KEY) ?
      notes.value.find((spot) => spot.note === key.slice(NOTE_KEY.length)) :
      frames.value.find((frame) => frame.screen === key);
    moveStart = item ? { screen: key, x: item.x, y: item.y } : null;
  }

  function moveFrame(screen: string, x: number, y: number) {
    startMove(screen);
    dragging = true;
    revision += 1;
    setFrame(screen, x, y);
  }

  function moveNote(id: string, x: number, y: number) {
    startMove(`${NOTE_KEY}${id}`);
    dragging = true;
    revision += 1;
    setNote(id, x, y);
  }

  // Gives a note's card a new size; it is saved when the drag ends, like a move.
  function resizeNote(id: string, width: number, height: number) {
    dragging = true;
    revision += 1;
    notes.value = notes.value.map((spot) => spot.note === id ? { ...spot, width, height } : spot);
  }

  // Where a frame, or a note under its key, stands now.
  function positionOf(key: string): { x: number; y: number } | null {
    const item = key.startsWith(NOTE_KEY) ?
      notes.value.find((spot) => spot.note === key.slice(NOTE_KEY.length)) :
      frames.value.find((frame) => frame.screen === key);
    return item ? { x: item.x, y: item.y } : null;
  }

  function flushSave() {
    if (pendingSave) {
      clearTimeout(pendingSave.timer);
      void pendingSave.run();
      pendingSave = null;
    }
  }

  function endMove() {
    dragging = false;
    if (moveStart) {
      const now = positionOf(moveStart.screen);
      if (now) {
        history.record({ screen: moveStart.screen, from: { x: moveStart.x, y: moveStart.y }, to: now });
      }
      moveStart = null;
    }
    save();
  }

  // Places a frame from the history and saves. A frame that no longer exists is skipped.
  function place(move: FrameMove | null, at: "from" | "to") {
    if (!move || dragging) {
      return;
    }
    const point = move[at];
    if (!positionOf(move.screen)) {
      return;
    }
    revision += 1;
    if (move.screen.startsWith(NOTE_KEY)) {
      setNote(move.screen.slice(NOTE_KEY.length), point.x, point.y);
    } else {
      setFrame(move.screen, point.x, point.y);
    }
    save();
  }

  function undo() {
    place(history.undo(), "from");
  }

  function redo() {
    place(history.redo(), "to");
  }

  function save() {
    if (error.value) {
      return;
    }
    flushPendingTimer();
    saving = true;
    revision += 1;
    const target = path.value;
    const placed = notes.value.length > 0 ? { notes: notes.value } : {};
    const body: Board = viewport.value ? { viewport: viewport.value, frames: frames.value, ...placed } : { frames: frames.value, ...placed };
    localText = serializeBoard(body);
    const run = async () => {
      try {
        await $fetch(`/api/boards/${encodePath(target)}`, { method: "PUT", body });
      } catch (failure) {
        error.value = errorMessage(failure);
      } finally {
        revision += 1;
        saving = pendingSave !== null;
      }
    };
    pendingSave = {
      run,
      timer: setTimeout(() => {
        pendingSave = null;
        void run();
      }, SAVE_DELAY_MS),
    };
  }

  function flushPendingTimer() {
    if (pendingSave) {
      clearTimeout(pendingSave.timer);
      pendingSave = null;
    }
  }

  watch(path, () => {
    flushSave();
    history.clear();
    moveStart = null;
    dragging = false;
    saving = false;
    localText = "";
    frames.value = [];
    notes.value = [];
    viewport.value = null;
    error.value = null;
    loaded.value = false;
    void refresh();
  });

  useIntervalFn(refresh, POLL_INTERVAL_MS);
  onMounted(refresh);
  onBeforeUnmount(flushSave);

  return { frames, notes, viewport, error, loaded, moveFrame, moveNote, resizeNote, endMove, refresh, undo, redo };
}
