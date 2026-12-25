<script setup lang="ts">
import { DEFAULT_FRAME_HEIGHT, DEFAULT_FRAME_WIDTH, FRAME_GAP, MIN_NOTE_SIZE, noteSize, roundLabelPosition, snapNote, sizeChoices, type NotePlace, type NoteRef, type Size } from "../../../shared/board";
import { undoKey } from "../../../shared/boardHistory";
import { commentInState, type CommentDraft } from "../../../shared/comments";
import type { DesignRound } from "../../../shared/designTree";
import type { ScreenStatus } from "../../../shared/screenStatus";
const CLICK_TOLERANCE_PX = 4;
const LIVE_MARGIN_PX = 400;
const SWEEP_INTERVAL_MS = 3000;

const props = defineProps<{
  canvas: string;
  frames: Frame[];
  rounds: DesignRound[];
  focus: string | null;
  // A screen is open over the board; it handles the keyboard meanwhile.
  suspended?: boolean;
  // The screen size of every frame on the canvas, from board.json; null is 1440 × 900.
  viewport: Size | null;
  // Notes on the canvas, where their cards stand, and their text.
  noteRefs: NoteRef[];
  notes: NotePlace[];
  noteTexts: Record<string, string>;
}>();

const emit = defineEmits<{
  move: [screen: string, x: number, y: number];
  "move-note": [note: string, x: number, y: number];
  "resize-note": [note: string, width: number, height: number];
  "move-end": [];
  viewport: [size: Size];
  undo: [];
  redo: [];
  focus: [frameId: string];
  open: [frameId: string];
  // Screens changed on disk here (deleted or brought back); the board reloads.
  changed: [];
}>();

const container = useTemplateRef<HTMLElement>("container");

// A reload keeps the board where the designer left it on this canvas, in this tab.
const viewKey = `studio-board-view:${props.canvas}`;
const savedView = parseSavedView(readSession(viewKey));
const restored = savedView !== null && savedView.focus === props.focus;
const camera = ref<Camera>(restored ? savedView.camera : { x: 60, y: 110, zoom: 0.5 });

function readSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

watchDebounced(camera, (value) => {
  try {
    sessionStorage.setItem(viewKey, JSON.stringify({ camera: value, focus: props.focus }));
  } catch {
    // Storage is full or blocked; the board still works, it just starts from the default view.
  }
}, { debounce: 200 });

const activeScreen = ref<string | null>(null);
const interacting = ref(false);

// Comments. In comment mode a click on a frame places a draft there instead of activating the frame.
const { comments, numbers, add, setStatus, remove } = useComments(toRef(props, "canvas"));
const commentMode = ref(false);
const showResolved = ref(false);
// Rejected frames can be hidden from the board; the frame in focus stays.
const hideRejected = useLocalStorage("studio-hide-rejected", false);
const rejectedCount = computed(() => props.frames.filter((frame) => statusOf(frame.screen) === "rejected").length);
const shownFrames = computed(() => hideRejected.value ?
  props.frames.filter((frame) => statusOf(frame.screen) !== "rejected" || frame.screen === props.focus) :
  props.frames);
const draft = ref<Omit<CommentDraft, "text"> | null>(null);
const selectedComment = ref<string | null>(null);
// The states each frame lists and shows; a comment is shown, and left, in the state the frame shows.
const frameStates = ref<Record<string, { states: string[]; current: string | null }>>({});

function onFrameStates(screen: string, states: string[], current: string | null) {
  frameStates.value = { ...frameStates.value, [screen]: { states, current } };
  if (draft.value?.screen === screen && draft.value.state !== (states.length > 1 ? current ?? undefined : undefined)) {
    draft.value = null;
  }
}

function stateOf(screen: string): string | undefined {
  const shown = frameStates.value[screen];
  return shown && shown.states.length > 1 && shown.current ? shown.current : undefined;
}

const shownComments = computed(() => comments.value.filter((comment) => {
  const shown = frameStates.value[comment.screen];
  return !shown || commentInState(comment, shown.states, shown.current);
}));

// Open comments per state of each screen, for the badges on the state switch.
const stateComments = computed(() => {
  const counts: Record<string, Record<string, number>> = {};
  for (const comment of comments.value) {
    const shown = frameStates.value[comment.screen];
    if (comment.status !== "open" || !shown || shown.states.length < 2) {
      continue;
    }
    const state = comment.state && shown.states.includes(comment.state) ? comment.state : shown.states[0]!;
    const forScreen = counts[comment.screen] ??= {};
    forScreen[state] = (forScreen[state] ?? 0) + 1;
  }
  return counts;
});

const openCount = computed(() => comments.value.filter((comment) => comment.status === "open").length);
const resolvedCount = computed(() => comments.value.length - openCount.value);

function toggleCommentMode() {
  commentMode.value = !commentMode.value;
  draft.value = null;
  activeScreen.value = null;
}

async function saveDraft(text: string) {
  if (draft.value) {
    const placed = draft.value;
    draft.value = null;
    await add({ ...placed, text });
  }
}

async function resolveComment(id: string) {
  selectedComment.value = null;
  await setStatus(id, "resolved");
}

// Comments are in page coordinates of the screen; on the board they follow the scroll inside the frame.
const scrollTick = ref(0);
let scrollFrame = 0;

function onFrameScroll() {
  if (!scrollFrame) {
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      scrollTick.value += 1;
    });
  }
}

onBeforeUnmount(() => cancelAnimationFrame(scrollFrame));

function frameIframe(screen: string): HTMLIFrameElement | null {
  return container.value?.querySelector<HTMLIFrameElement>(`iframe[data-frame-iframe="${CSS.escape(screen)}"]`) ?? null;
}

function locateInFrame(screen: string, x: number, y: number) {
  void scrollTick.value;
  void live.value;
  return pageToFrame(frameIframe(screen), { x, y });
}

async function removeComment(id: string) {
  selectedComment.value = null;
  await remove(id);
}

// Panning the board. A click without movement over a frame activates it; dragging pans even over a frame.
let pan: { x: number; y: number; moved: number; overlay: string | null; point: { x: number; y: number } | null } | null = null;

function onPointerDown(event: PointerEvent) {
  // The right button, and Ctrl with the left one on a Mac, open the context menu: no pan, no capture.
  if (isContextPress(event)) {
    return;
  }
  const target = event.target as HTMLElement;
  const overlayElement = target.closest<HTMLElement>("[data-frame-overlay]");
  const overlay = overlayElement?.dataset.frameOverlay ?? null;
  const bounds = overlayElement?.getBoundingClientRect();
  const point = bounds ? { x: (event.clientX - bounds.left) / camera.value.zoom, y: (event.clientY - bounds.top) / camera.value.zoom } : null;
  container.value?.setPointerCapture(event.pointerId);
  pan = { x: event.clientX, y: event.clientY, moved: 0, overlay, point };
  activeScreen.value = null;
  selectedComment.value = null;
  interacting.value = true;
}

function onPointerMove(event: PointerEvent) {
  if (!pan) {
    return;
  }
  const dx = event.clientX - pan.x;
  const dy = event.clientY - pan.y;
  pan = { ...pan, x: event.clientX, y: event.clientY, moved: pan.moved + Math.hypot(dx, dy) };
  camera.value = panBy(camera.value, dx, dy);
}

function onPointerUp() {
  if (pan && pan.moved < CLICK_TOLERANCE_PX) {
    if (commentMode.value) {
      draft.value = pan.overlay && pan.point ? { screen: pan.overlay, ...frameToPage(frameIframe(pan.overlay), pan.point), ...(stateOf(pan.overlay) ? { state: stateOf(pan.overlay) } : {}) } : null;
    } else if (pan.overlay) {
      activeScreen.value = pan.overlay;
    }
  }
  pan = null;
  interacting.value = false;
}

function onWheel(event: WheelEvent) {
  if (event.metaKey || event.ctrlKey) {
    const bounds = container.value?.getBoundingClientRect();
    if (bounds) {
      camera.value = zoomAt(camera.value, event.clientX - bounds.left, event.clientY - bounds.top, wheelZoomFactor(event.deltaY));
    }
    return;
  }
  camera.value = panBy(camera.value, -event.deltaX, -event.deltaY);
}

function onFrameMove(frame: Frame, dx: number, dy: number) {
  emit("move", frame.screen, frame.x + dx, frame.y + dy);
}

// A dragged card follows the pointer and snaps to the lines of frames and other cards near it; the lines it
// snapped to show while it is dragged. `noteDrag` is where the pointer would put it without snapping.
const SNAP_PX = 12;
let noteDrag: { note: string; x: number; y: number } | null = null;
const guides = ref<{ x: number | null; y: number | null } | null>(null);

function onNoteMove(place: NotePlace, dx: number, dy: number) {
  if (noteDrag?.note !== place.note) {
    noteDrag = { note: place.note, x: place.x, y: place.y };
  }
  noteDrag = { ...noteDrag, x: noteDrag.x + dx, y: noteDrag.y + dy };
  const others = shownNotes.value
    .filter((note) => note.place.note !== place.note)
    .map((note) => ({ x: note.place.x, y: note.place.y, width: noteWidth(note.place), height: noteHeight(note.place) }));
  const snapped = snapNote(noteDrag, { width: noteWidth(place), height: noteHeight(place) }, shownFrames.value, others, SNAP_PX / camera.value.zoom);
  guides.value = snapped.guides;
  emit("move-note", place.note, snapped.x, snapped.y);
}

// Writing notes on the board: a card being edited, and a new one for a screen, opened from its frame's ⋯ menu
// where the board will place it (right of the frame, or under the screen's last note).
const editingNote = ref<string | null>(null);
const newNote = ref<{ screen: string; x: number; y: number } | null>(null);

function addNote(screen: string) {
  const frame = props.frames.find((candidate) => candidate.screen === screen);
  if (!frame) {
    return;
  }
  const own = shownNotes.value.filter((note) => note.ref.screen === screen).map((note) => note.place);
  const lowest = own.reduce<NotePlace | null>((low, place) => (!low || place.y > low.y ? place : low), null);
  newNote.value = lowest ?
    { screen, x: lowest.x, y: lowest.y + noteHeight(lowest) + FRAME_GAP } :
    { screen, x: frame.x + frame.width + FRAME_GAP, y: frame.y };
  editingNote.value = null;
}

async function saveNote(change: { note: string } | { screen: string }, text: string) {
  try {
    await $fetch(`/api/canvas-notes/${encodePath(props.canvas)}`, { method: "PUT", body: { ...change, text } });
    editingNote.value = null;
    newNote.value = null;
    emit("changed");
  } catch (failure) {
    const message = (failure as { statusMessage?: string }).statusMessage;
    toast.add({ title: message ?? "Could not save the note", color: "error" });
  }
}

function onNoteMoveEnd() {
  noteDrag = null;
  guides.value = null;
  onFrameMoveEnd();
}

const noteWidth = (place: NotePlace) => place.width ?? noteCard.value.width;
const noteHeight = (place: NotePlace) => place.height ?? noteCard.value.height;

function onNoteResize(place: NotePlace, dx: number, dy: number) {
  emit("resize-note", place.note, Math.max(MIN_NOTE_SIZE.width, noteWidth(place) + dx), Math.max(MIN_NOTE_SIZE.height, noteHeight(place) + dy));
}

// The cards on the board: a note whose screen's frame is hidden as rejected is hidden with it.
const noteCard = computed(() => noteSize(props.viewport ?? { width: DEFAULT_FRAME_WIDTH, height: DEFAULT_FRAME_HEIGHT }));
const shownNotes = computed(() => {
  const shownScreens = new Set(shownFrames.value.map((frame) => frame.screen));
  return props.notes.flatMap((place) => {
    const ref = props.noteRefs.find((candidate) => candidate.id === place.note);
    if (!ref || (ref.screen && !shownScreens.has(ref.screen))) {
      return [];
    }
    return [{ place, ref, text: props.noteTexts[place.note] ?? "" }];
  });
});

function onFrameMoveEnd() {
  interacting.value = false;
  emit("move-end");
}

function isTyping(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  return !!target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (props.suspended) {
    return;
  }
  const history = isTyping(event) || interacting.value ? null : undoKey(event);
  if (history) {
    event.preventDefault();
    if (history === "undo") {
      emit("undo");
    } else {
      emit("redo");
    }
    return;
  }
  if (event.key === "Escape") {
    if (draft.value || selectedComment.value) {
      draft.value = null;
      selectedComment.value = null;
    } else if (commentMode.value) {
      commentMode.value = false;
    }
    activeScreen.value = null;
  } else if (event.key === "c" && !event.metaKey && !event.ctrlKey && !event.altKey && !isTyping(event) && activeScreen.value === null) {
    toggleCommentMode();
  } else if (event.key === "n" && !event.metaKey && !event.ctrlKey && !event.altKey && !isTyping(event) && activeScreen.value === null) {
    showNextChange();
  }
});

useEventListener(window, "message", (event: MessageEvent) => {
  if (!props.suspended && event.origin === location.origin && event.data?.type === "studio:escape") {
    activeScreen.value = null;
    window.focus();
  }
});

// Focus on a frame from ?frame=. Once when the id first appears and on every focus change, not on polled frame updates.
const appliedFocus = ref<string | null>(restored ? props.focus : null);
const focusedFrame = computed(() => props.frames.find((frame) => frame.screen === props.focus) ?? null);

function applyFocus() {
  const frame = focusedFrame.value;
  if (!frame || appliedFocus.value === props.focus) {
    return;
  }
  appliedFocus.value = props.focus;
  camera.value = centerOn(frame, container.value?.clientWidth ?? 0, container.value?.clientHeight ?? 0, camera.value.zoom);
}

// While a screen is open over the board, and when it closes, the board stays where the designer left it.
watch(() => [props.focus, props.suspended] as const, ([focus, suspended], [, wasSuspended]) => {
  if (suspended || wasSuspended) {
    appliedFocus.value = focus;
    return;
  }
  appliedFocus.value = null;
  applyFocus();
});
watch(focusedFrame, applyFocus);
onMounted(applyFocus);

// Repeated focus from the submenu, even when the address does not change.
const { request: focusRequest } = useBoardFocus();
watch(() => focusRequest.value.count, () => {
  const frame = props.frames.find((candidate) => candidate.screen === focusRequest.value.id);
  if (frame) {
    camera.value = centerOn(frame, container.value?.clientWidth ?? 0, container.value?.clientHeight ?? 0, camera.value.zoom);
  }
});

// Screens added or edited since the designer last looked. Clicking or opening a frame counts as looking.
const { changes, seen } = useSeenScreens(toRef(props, "canvas"), toRef(props, "rounds"));
const changedScreens = computed(() => shownFrames.value
  .filter((frame) => changes.value[frame.screen])
  .sort((a, b) => a.y - b.y || a.x - b.x)
  .map((frame) => frame.screen));
let changeCursor = -1;

watch(activeScreen, (screen) => {
  if (screen) {
    seen([screen]);
  }
});

// Each click moves the camera to the next changed frame, top to bottom, left to right.
function showNextChange() {
  const screens = changedScreens.value;
  if (screens.length === 0) {
    return;
  }
  changeCursor = (changeCursor + 1) % screens.length;
  const frame = props.frames.find((candidate) => candidate.screen === screens[changeCursor]);
  if (frame) {
    camera.value = centerOn(frame, container.value?.clientWidth ?? 0, container.value?.clientHeight ?? 0, camera.value.zoom);
  }
}

function openFrame(screen: string) {
  seen([screen]);
  emit("open", screen);
}

// A screen's status, or null when it can have one but has none; undefined outside a numbered round.
function statusOf(screen: string): ScreenStatus | null | undefined {
  const round = props.rounds.find((candidate) => candidate.screens.includes(screen));
  return round && round.name !== null ? round.status?.[screen] ?? null : undefined;
}

const { refresh: refreshTree } = useDesignTree();
const toast = useToast();

const UNDO_TOAST_MS = 10_000;

// Deleting a screen at once: it goes with its notes and comments to the canvas's trash, and a notice offers Undo.
function deletedWith(screen: string): string {
  const notes = props.noteRefs.filter((ref) => ref.screen === screen).length;
  const count = comments.value.filter((comment) => comment.screen === screen).length;
  const parts = [
    ...(notes === 1 ? ["its note"] : notes > 1 ? [`${notes} notes`] : []),
    ...(count === 1 ? ["1 comment"] : count > 1 ? [`${count} comments`] : []),
  ];
  return parts.length > 0 ? `, with ${parts.join(" and ")}` : "";
}

async function deleteScreen(screen: string) {
  const what = deletedWith(screen);
  try {
    const { trash } = await $fetch<{ trash: string }>(`/api/screens/${encodePath(props.canvas)}`, { method: "DELETE", body: { screen } });
    activeScreen.value = null;
    await refreshTree();
    emit("changed");
    toast.add({
      title: `${screen} deleted${what}`,
      icon: "i-lucide-trash-2",
      color: "neutral",
      // Long enough to notice and take it back.
      duration: UNDO_TOAST_MS,
      actions: [{ label: "Undo", color: "neutral", variant: "outline", onClick: () => void restoreScreen(trash) }],
    });
  } catch {
    toast.add({ title: `Could not delete ${screen}`, color: "error" });
  }
}

// Deleting a note: the same, for its .md file alone.
async function deleteNoteFile(note: string) {
  try {
    const { trash } = await $fetch<{ trash: string }>(`/api/canvas-notes/${encodePath(props.canvas)}`, { method: "DELETE", body: { note } });
    emit("changed");
    toast.add({
      title: `${note}.md deleted`,
      icon: "i-lucide-trash-2",
      color: "neutral",
      duration: UNDO_TOAST_MS,
      actions: [{ label: "Undo", color: "neutral", variant: "outline", onClick: () => void restoreNoteFile(trash) }],
    });
  } catch {
    toast.add({ title: `Could not delete ${note}.md`, color: "error" });
  }
}

async function restoreNoteFile(trash: string) {
  try {
    await $fetch(`/api/canvas-notes/${encodePath(props.canvas)}`, { method: "POST", body: { restore: trash } });
    emit("changed");
  } catch (failure) {
    const message = (failure as { statusMessage?: string }).statusMessage;
    toast.add({ title: message ?? "Could not bring the note back", color: "error" });
  }
}

async function restoreScreen(trash: string) {
  try {
    await $fetch(`/api/screens/${encodePath(props.canvas)}`, { method: "POST", body: { restore: trash } });
    await refreshTree();
    emit("changed");
  } catch (failure) {
    const message = (failure as { statusMessage?: string }).statusMessage;
    toast.add({ title: message ?? "Could not bring the screen back", color: "error" });
  }
}

async function setScreenStatus(screen: string, status: ScreenStatus | null) {
  try {
    await $fetch(`/api/status/${encodePath(props.canvas)}`, { method: "PATCH", body: { screen, status } });
    await refreshTree();
  } catch {
    toast.add({ title: "Could not save the status", color: "error" });
  }
}

// The canvas size menu. The monitor the studio is on, in CSS pixels: on a Retina screen the size macOS shows things at.
const canvasSize = computed(() => props.viewport ?? { width: DEFAULT_FRAME_WIDTH, height: DEFAULT_FRAME_HEIGHT });
const sizeLabel = computed(() => `${canvasSize.value.width} × ${canvasSize.value.height}`);
const monitor = { width: Math.round(window.screen.width), height: Math.round(window.screen.height) };
const sizeItems = computed(() => sizeChoices(monitor).map((size) => ({
  label: `${size.width} × ${size.height}`,
  description: size.label,
  type: "checkbox" as const,
  checked: size.width === canvasSize.value.width && size.height === canvasSize.value.height,
  onSelect: () => emit("viewport", { width: size.width, height: size.height }),
})));

// The board's context menu: what its toolbar does, at the pointer. Frames and notes have their own; the toolbar,
// comments and text fields keep the browser's menu.
const boardItems = computed(() => [
  [{ label: "Screen size", icon: "i-lucide-monitor", children: [sizeItems.value] }],
  [
    { label: "Comment", icon: "i-lucide-message-square-plus", type: "checkbox" as const, checked: commentMode.value, kbds: ["C"], onSelect: toggleCommentMode },
    ...(changedScreens.value.length > 0 ?
      [
        { label: "Show next change", icon: "i-lucide-sparkles", kbds: ["N"], onSelect: showNextChange },
        { label: "Mark all as seen", icon: "i-lucide-check-check", onSelect: () => seen(changedScreens.value) },
      ] :
      []),
  ],
  [
    ...(rejectedCount.value > 0 ? [{ label: "Hide rejected frames", type: "checkbox" as const, checked: hideRejected.value, onSelect: () => { hideRejected.value = !hideRejected.value; } }] : []),
    ...(resolvedCount.value > 0 ? [{ label: "Show resolved comments", type: "checkbox" as const, checked: showResolved.value, onSelect: () => { showResolved.value = !showResolved.value; } }] : []),
  ],
].filter((group) => group.length > 0));

function onContextMenuCapture(event: MouseEvent) {
  if (keepsBrowserMenu(event.target)) {
    event.stopImmediatePropagation();
  }
}

const origins = computed(() => Object.assign({}, ...props.rounds.map((round) => round.sources)) as Record<string, string>);

// Rounds with a label. The implicit round gets a label only when the canvas also has numbered rounds.
const labels = computed(() => {
  const numbered = props.rounds.some((round) => round.name !== null);
  return props.rounds.flatMap((round) => {
    if (round.name === null && !numbered) {
      return [];
    }
    const position = roundLabelPosition(props.frames.filter((frame) => round.screens.includes(frame.screen)));
    return position ? [{ key: round.name ?? "", round, title: round.name === null ? "Screens" : round.title, position }] : [];
  });
});

// Which frames are live.
const live = shallowRef(new Set<string>());
const lastSeen = new Map<string, number>();
// Frames that were started and have not loaded yet, with the time they started.
const loading = new Map<string, number>();

// Sizes are read directly: ResizeObserver does not run in a hidden tab and frames would not load.
// A rejected frame is not loaded, so it takes no memory, until the designer clicks it.
function currentVisible(): Set<string> {
  const width = container.value?.clientWidth ?? 0;
  const height = container.value?.clientHeight ?? 0;
  return new Set(
    props.frames
      .filter((frame) => statusOf(frame.screen) !== "rejected" || activeScreen.value === frame.screen)
      .filter((frame) => isNearViewport(frame, camera.value, width, height, LIVE_MARGIN_PX))
      .map((frame) => frame.screen),
  );
}

function evict(screens: string[]) {
  if (screens.length === 0) {
    return;
  }
  const next = new Set(live.value);
  for (const screen of screens) {
    next.delete(screen);
    lastSeen.delete(screen);
  }
  live.value = next;
}

function currentEvictions(incoming: number) {
  return pickEvictions({
    lastSeen,
    visible: currentVisible(),
    onBoard: new Set(props.frames.map((frame) => frame.screen)),
    now: Date.now(),
    incoming,
  });
}

useIntervalFn(() => {
  const now = Date.now();
  const visible = currentVisible();
  for (const screen of live.value) {
    if (visible.has(screen)) {
      lastSeen.set(screen, now);
    }
  }
  // The frame the designer looks at first, then outwards.
  const waiting = nearestToCenter(
    props.frames.filter((frame) => visible.has(frame.screen) && !live.value.has(frame.screen)),
    camera.value,
    container.value?.clientWidth ?? 0,
    container.value?.clientHeight ?? 0,
  )?.screen;
  if (!waiting || !canMount(loading, live.value, now)) {
    return;
  }
  if (live.value.size >= MAX_LIVE) {
    evict(currentEvictions(1));
  }
  if (live.value.size < MAX_LIVE) {
    lastSeen.set(waiting, now);
    loading.set(waiting, now);
    live.value = new Set(live.value).add(waiting);
  }
}, MOUNT_TICK_MS);

useIntervalFn(() => evict(currentEvictions(0)), SWEEP_INTERVAL_MS);
</script>

<template>
  <!-- overflow-clip, not overflow-hidden: a hidden container can still be scrolled, and a screen that focuses
       something on load would scroll the board away from the camera, so zoom would miss the cursor. -->
  <UContextMenu
    :items="boardItems"
    :modal="false"
  >
    <div
      ref="container"
      class="relative size-full touch-none overflow-clip overscroll-contain bg-muted select-none"
      :class="{ '[&_[data-frame-overlay]]:cursor-crosshair': commentMode }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel.prevent="onWheel"
      @contextmenu.capture="onContextMenuCapture"
    >
      <div
        class="absolute top-0 left-0 origin-top-left"
        :style="{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})` }"
      >
        <StudioRoundLabel
          v-for="label in labels"
          :key="`round-${label.key}`"
          :description="label.round.description"
          :invalid="label.round.invalid"
          :title="label.title"
          :x="label.position.x"
          :y="label.position.y"
          :zoom="camera.zoom"
        />
        <StudioNoteLinks
          :frames="shownFrames"
          :notes="shownNotes.flatMap((note) => (note.ref.screen ? [{ place: note.place, screen: note.ref.screen }] : []))"
          :size="noteCard"
          :zoom="camera.zoom"
        />
        <div
          v-if="guides?.x != null"
          class="pointer-events-none absolute bg-primary"
          :style="{ left: `${guides.x}px`, top: '-100000px', width: `${1 / camera.zoom}px`, height: '200000px' }"
        />
        <div
          v-if="guides?.y != null"
          class="pointer-events-none absolute bg-primary"
          :style="{ top: `${guides.y}px`, left: '-100000px', height: `${1 / camera.zoom}px`, width: '200000px' }"
        />
        <StudioNoteCard
          v-for="note in shownNotes"
          :id="note.place.note"
          :key="`note-${note.place.note}`"
          :forScreen="note.ref.screen !== null"
          :height="noteHeight(note.place)"
          :text="note.text"
          :width="noteWidth(note.place)"
          :x="note.place.x"
          :y="note.place.y"
          :zoom="camera.zoom"
          @move-start="interacting = true"
          @move="(dx, dy) => onNoteMove(note.place, dx, dy)"
          @move-end="onNoteMoveEnd"
          @delete="deleteNoteFile(note.place.note)"
          :editing="editingNote === note.place.note"
          @edit="editingNote = note.place.note; newNote = null"
          @save="(text) => saveNote({ note: note.place.note }, text)"
          @cancel="editingNote = null"
          @resize="(dx, dy) => onNoteResize(note.place, dx, dy)"
        />
        <StudioFrame
          v-for="frame in shownFrames"
          :key="frame.screen"
          :active="activeScreen === frame.screen"
          :canvas="canvas"
          :change="changes[frame.screen] ?? null"
          :focused="focusedFrame?.screen === frame.screen"
          :frame="frame"
          :interacting="interacting"
          :live="live.has(frame.screen)"
          :origin="origins[frame.screen] ?? null"
          :stateComments="stateComments[frame.screen] ?? {}"
          :status="statusOf(frame.screen)"
          :zoom="camera.zoom"
          @focus="(id) => emit('focus', id)"
          @loaded="loading.delete(frame.screen)"
          @open="openFrame"
          @status="setScreenStatus"
          @delete="deleteScreen"
          @add-note="addNote"
          @scroll="onFrameScroll"
          @states="onFrameStates"
          @move-start="interacting = true"
          @move="(dx, dy) => onFrameMove(frame, dx, dy)"
          @move-end="onFrameMoveEnd"
        />
        <!-- After the frames: a new note's card may stand where a frame is until it is saved and placed. -->
        <StudioNoteCard
          v-if="newNote"
          :id="null"
          editing
          forScreen
          :height="noteCard.height"
          text=""
          :width="noteCard.width"
          :x="newNote.x"
          :y="newNote.y"
          :zoom="camera.zoom"
          @cancel="newNote = null"
          @save="(text) => saveNote({ screen: newNote!.screen }, text)"
        />
      </div>

      <StudioComments
        v-model:selected="selectedComment"
        data-browser-menu
        :camera="camera"
        :comments="shownComments"
        :draft="draft"
        :frames="shownFrames"
        :locate="locateInFrame"
        :numbers="numbers"
        :showResolved="showResolved"
        @cancel="draft = null"
        @remove="removeComment"
        @reopen="(id) => setStatus(id, 'open')"
        @resolve="resolveComment"
        @save="saveDraft"
      />

      <div
        class="absolute top-3 right-3 flex items-center gap-2"
        data-browser-menu
        @pointerdown.stop
      >
        <UDropdownMenu
          :content="{ align: 'end' }"
          :items="sizeItems"
          :modal="false"
        >
          <UTooltip
            :content="{ side: 'bottom' }"
            text="Screen size of every frame on this canvas"
          >
            <UButton
              :aria-label="`Screen size ${sizeLabel}`"
              class="tabular-nums"
              color="neutral"
              icon="i-lucide-monitor"
              size="sm"
              trailingIcon="i-lucide-chevron-down"
              variant="outline"
            >
              {{ sizeLabel }}
            </UButton>
          </UTooltip>
        </UDropdownMenu>
        <UFieldGroup v-if="changedScreens.length > 0">
          <UTooltip
            :content="{ side: 'bottom' }"
            :kbds="['N']"
            text="Show the next new or changed frame"
          >
            <UButton
              color="primary"
              icon="i-lucide-sparkles"
              size="sm"
              variant="soft"
              @click="showNextChange"
            >
              Changed<span class="tabular-nums"> · {{ changedScreens.length }}</span>
            </UButton>
          </UTooltip>
          <UTooltip
            :content="{ side: 'bottom' }"
            text="Mark all as seen"
          >
            <UButton
              aria-label="Mark all as seen"
              color="primary"
              icon="i-lucide-check-check"
              size="sm"
              variant="soft"
              @click="seen(changedScreens)"
            />
          </UTooltip>
        </UFieldGroup>
        <UTooltip
          v-if="rejectedCount > 0"
          :content="{ side: 'bottom' }"
          :text="hideRejected ? 'Show rejected frames' : 'Hide rejected frames'"
        >
          <UButton
            color="neutral"
            :icon="hideRejected ? 'i-lucide-eye-off' : 'i-lucide-eye'"
            size="sm"
            :variant="hideRejected ? 'soft' : 'ghost'"
            @click="hideRejected = !hideRejected"
          >
            Rejected<span class="tabular-nums"> · {{ rejectedCount }}</span>
          </UButton>
        </UTooltip>
        <UButton
          v-if="resolvedCount > 0"
          :variant="showResolved ? 'soft' : 'ghost'"
          color="neutral"
          size="sm"
          @click="showResolved = !showResolved"
        >
          Resolved {{ resolvedCount }}
        </UButton>
        <UTooltip
          :content="{ side: 'bottom' }"
          :kbds="['C']"
          text="Click a frame to comment"
        >
          <UButton
            :variant="commentMode ? 'solid' : 'outline'"
            color="neutral"
            icon="i-lucide-message-square-plus"
            size="sm"
            @click="toggleCommentMode"
          >
            Comment<span
              v-if="openCount > 0"
              class="tabular-nums"
            > · {{ openCount }}</span>
          </UButton>
        </UTooltip>
      </div>

    </div>
  </UContextMenu>
</template>
