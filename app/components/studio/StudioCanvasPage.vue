<script setup lang="ts">
import { canvasNotes, type Size } from "../../../shared/board";
import type { DesignNode } from "../../../shared/designTree";

const props = defineProps<{ path: string; node: DesignNode }>();

const route = useRoute();
const router = useRouter();

const { requestFocus } = useBoardFocus();
// The studio opens here next time.
const { remember } = useLastCanvas();
watch(() => props.path, (canvas) => remember(canvas), { immediate: true });
const path = toRef(props, "path");
const { frames, notes, viewport, error, loaded, moveFrame, moveNote, resizeNote, endMove, refresh, undo, redo } = useBoard(path);

// Notes on the canvas: its .md files and those in its rounds, as cards on the board.
const NOTES_POLL_MS = 2000;
const noteRefs = computed(() => canvasNotes(props.node.rounds, props.node.notes));
const { data: noteData, refresh: refreshNotes } = useFetch<{ notes: { id: string; text: string }[] }>(
  () => `/api/canvas-notes/${encodePath(path.value)}`,
  { default: () => ({ notes: [] }) },
);
useIntervalFn(() => void refreshNotes(), NOTES_POLL_MS);
const noteTexts = computed(() => Object.fromEntries(noteData.value.notes.map((note) => [note.id, note.text])));
const toast = useToast();

// The screen size of the canvas goes to its board.json; every frame of the canvas takes that size.
async function setViewport(size: Size) {
  try {
    await $fetch(`/api/viewport/${encodePath(path.value)}`, { method: "PATCH", body: size });
    await refresh();
  } catch {
    toast.add({ title: "Could not change the screen size", color: "error" });
  }
}

const focus = computed(() => {
  const value = [route.query.frame].flat()[0];
  return typeof value === "string" && value !== "" ? value : null;
});

function focusFrame(frameId: string) {
  router.replace({ query: { ...route.query, frame: frameId } });
  requestFocus(frameId);
}

// A screen shown over the whole board: ?frame=<screen>&view=full, so it can be linked and reloaded.
const fullScreen = computed(() => [route.query.view].flat()[0] === "full" ? focus.value : null);
// Opened from the board in this visit: closing goes back in history, so the browser's Back closes it too.
let openedHere = false;

function openFull(frameId: string) {
  openedHere = true;
  router.push({ query: { ...route.query, frame: frameId, view: "full" } });
}

function showFull(frameId: string) {
  router.replace({ query: { ...route.query, frame: frameId, view: "full" } });
}

function closeFull() {
  // Stepping between screens replaces the entry, so the one before is still the board.
  if (openedHere && window.history.state?.back) {
    openedHere = false;
    router.back();
    return;
  }
  openedHere = false;
  router.replace({ query: { ...route.query, view: undefined } });
}
</script>

<template>
  <p
    v-if="error"
    class="p-8 text-error"
  >
    {{ error }}
  </p>
  <p
    v-else-if="loaded && frames.length === 0"
    class="p-8 text-muted"
  >
    This folder has no screens yet.
  </p>
  <div
    v-else
    class="relative size-full"
  >
    <StudioBoard
      :key="path"
      :canvas="path"
      :focus="focus"
      :frames="frames"
      :noteRefs="noteRefs"
      :notes="notes"
      :noteTexts="noteTexts"
      :rounds="node.rounds"
      :suspended="fullScreen !== null"
      :viewport="viewport"
      @focus="focusFrame"
      @move="moveFrame"
      @move-note="moveNote"
      @resize-note="resizeNote"
      @changed="refresh(); refreshNotes()"
      @move-end="endMove"
      @redo="redo"
      @viewport="setViewport"
      @undo="undo"
      @open="openFull"
    />
    <StudioFullView
      v-if="fullScreen"
      :canvas="path"
      :rounds="node.rounds"
      :screen="fullScreen"
      @close="closeFull"
      @go="showFull"
    />
  </div>
</template>
