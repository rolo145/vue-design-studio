<script setup lang="ts">
import { noteTitle } from "../../../shared/noteTitle";

// A note on the board: a header like a frame's (its icon and title, dragged to move it) and the .md text in a
// box as tall as a frame, scrolling when it is longer. The text is at the same scale as the pages in the frames
// beside it (TEXT_SCALE 1), so a note reads like the screen it explains. Double-clicking the text turns the card
// into an editor of its .md text: ⌘↵ or Save writes it, Esc or Cancel leaves it as it was. A new note (`id` null)
// is the editor from the start.
const TEXT_SCALE = 1;

const props = defineProps<{
  // null for a note being written that has no file yet.
  id: string | null;
  // The note belongs to a screen (02/b-wide.md); otherwise it is free.
  forScreen: boolean;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
  editing?: boolean;
}>();

const emit = defineEmits<{
  "move-start": [];
  move: [dx: number, dy: number];
  "move-end": [];
  // The bottom right corner was dragged by dx, dy board pixels; the card grows or shrinks by as much.
  resize: [dx: number, dy: number];
  delete: [];
  edit: [];
  save: [text: string];
  cancel: [];
}>();

const moreItems = [[{ label: "Delete", icon: "i-lucide-trash-2", color: "error" as const, onSelect: () => emit("delete") }]];
// A right click on the card opens Edit and the ⋯ menu's actions at the pointer; while it is edited, the text
// field keeps the browser's menu.
const contextItems = [[{ label: "Edit", icon: "i-lucide-pencil", onSelect: () => emit("edit") }], ...moreItems];

const scale = computed(() => labelScale(props.zoom));
// The header shows the note's first heading; its file is in the tooltip.
const parts = computed(() => noteTitle(props.text, props.id ? `${props.id}.md` : "New note"));
const body = useTemplateRef<HTMLElement>("body");

// The text while it is written, from the note's text each time editing starts.
const draft = ref("");
const field = useTemplateRef<{ textareaRef?: HTMLTextAreaElement }>("field");
watch(() => props.editing, async (editing) => {
  if (editing) {
    draft.value = props.text;
    await nextTick();
    // After the press that opened it is over: its default action would take the focus away again.
    setTimeout(() => field.value?.textareaRef?.focus(), 0);
  }
}, { immediate: true });

// A double click on the text starts editing. The board captures the pointer on press, so the browser's dblclick
// never reaches the card: two presses close in time and place count as one.
const DOUBLE_CLICK_MS = 400;
const DOUBLE_CLICK_PX = 6;
let lastPress: { time: number; x: number; y: number } | null = null;

function onBodyDown(event: PointerEvent) {
  if (event.button !== 0) {
    return;
  }
  const now = { time: event.timeStamp, x: event.clientX, y: event.clientY };
  if (lastPress && now.time - lastPress.time < DOUBLE_CLICK_MS && Math.hypot(now.x - lastPress.x, now.y - lastPress.y) < DOUBLE_CLICK_PX) {
    lastPress = null;
    event.preventDefault();
    emit("edit");
    return;
  }
  lastPress = now;
}

function onEditorKey(event: KeyboardEvent) {
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    if (draft.value.trim() !== "") {
      emit("save", draft.value);
    }
  } else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    emit("cancel");
  }
}

let last: { x: number; y: number } | null = null;

// Only the left button moves a note; other buttons go on to the board, which pans.
function onHeaderDown(event: PointerEvent) {
  if (event.button !== 0 || isContextPress(event)) {
    return;
  }
  event.stopPropagation();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  last = { x: event.clientX, y: event.clientY };
  emit("move-start");
}

function onHeaderMove(event: PointerEvent) {
  if (!last) {
    return;
  }
  emit("move", (event.clientX - last.x) / props.zoom, (event.clientY - last.y) / props.zoom);
  last = { x: event.clientX, y: event.clientY };
}

function onHeaderUp() {
  if (last) {
    last = null;
    emit("move-end");
  }
}

// Dragging the bottom right corner resizes the card.
let corner: { x: number; y: number } | null = null;

function onCornerDown(event: PointerEvent) {
  if (event.button !== 0) {
    return;
  }
  event.stopPropagation();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  corner = { x: event.clientX, y: event.clientY };
  emit("move-start");
}

function onCornerMove(event: PointerEvent) {
  if (!corner) {
    return;
  }
  emit("resize", (event.clientX - corner.x) / props.zoom, (event.clientY - corner.y) / props.zoom);
  corner = { x: event.clientX, y: event.clientY };
}

function onCornerUp() {
  if (corner) {
    corner = null;
    emit("move-end");
  }
}

// The wheel scrolls a long note while it can; at its ends, and with ⌘ or Ctrl for zoom, the board takes it.
function onWheel(event: WheelEvent) {
  const element = body.value;
  if (!element || event.metaKey || event.ctrlKey) {
    return;
  }
  const down = event.deltaY > 0;
  const canScroll = down ? element.scrollTop + element.clientHeight < element.scrollHeight - 1 : element.scrollTop > 0;
  if (canScroll) {
    event.stopPropagation();
    element.scrollTop += event.deltaY / props.zoom / TEXT_SCALE;
  }
}
</script>

<template>
  <UContextMenu
    :disabled="editing || id === null"
    :items="contextItems"
    :modal="false"
  >
    <div
      class="absolute"
      :data-browser-menu="editing || id === null ? '' : undefined"
      data-note-card
      :style="{ left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` }"
    >
      <div
        class="absolute bottom-full left-0 flex w-full cursor-grab touch-none items-center font-medium text-muted select-none active:cursor-grabbing"
        data-note-header
        :style="{ fontSize: `${13 / scale}px`, height: `${30 / scale}px`, gap: `${6 / scale}px` }"
        @pointerdown="onHeaderDown"
        @pointermove="onHeaderMove"
        @pointerup="onHeaderUp"
        @pointercancel="onHeaderUp"
      >
        <UIcon
          class="shrink-0 text-dimmed"
          :name="forScreen ? 'i-lucide-sticky-note' : 'i-lucide-file-text'"
          :style="{ width: `${14 / scale}px`, height: `${14 / scale}px` }"
        />
        <span
          class="min-w-0 flex-1 truncate"
          :title="id ? `${id}.md` : undefined"
        >{{ editing ? noteTitle(draft, id ? `${id}.md` : "New note").title : parts.title }}</span>
        <UDropdownMenu
          v-if="!editing"
          :content="{ align: 'end' }"
          :items="moreItems"
          :modal="false"
        >
          <button
            aria-label="More"
            class="flex shrink-0 cursor-pointer items-center justify-center rounded text-dimmed hover:text-highlighted"
            :style="{ width: `${20 / scale}px`, height: `${20 / scale}px` }"
            type="button"
            @pointerdown.stop
          >
            <UIcon
              name="i-lucide-ellipsis"
              :style="{ width: `${14 / scale}px`, height: `${14 / scale}px` }"
            />
          </button>
        </UDropdownMenu>
      </div>
      <div
        v-if="editing"
        class="flex size-full flex-col gap-2 overflow-hidden rounded-sm border-2 border-inverted bg-default p-3"
        data-note-editor
        @pointerdown.stop
        @wheel.stop
      >
        <UTextarea
          ref="field"
          v-model="draft"
          class="min-h-0 flex-1"
          placeholder="# Title&#10;&#10;Why the screen is like this, or a detail it does not show."
          :ui="{ base: 'h-full resize-none font-mono text-sm' }"
          variant="none"
          @keydown="onEditorKey"
        />
        <div class="flex shrink-0 items-center gap-2">
          <p class="flex-1 text-xs text-dimmed">
            ⌘↵ to save · Esc to cancel
          </p>
          <UButton
            color="neutral"
            label="Cancel"
            size="sm"
            variant="ghost"
            @click="emit('cancel')"
          />
          <UButton
            color="neutral"
            :disabled="draft.trim() === ''"
            label="Save"
            size="sm"
            @click="emit('save', draft)"
          />
        </div>
      </div>
      <div
        v-else
        class="group relative size-full overflow-hidden rounded-sm border border-default bg-default hover:border-inverted"
        @pointerdown="onBodyDown"
      >
        <div
          ref="body"
          class="origin-top-left overflow-y-auto p-4 text-sm"
          :style="{ width: `${width / TEXT_SCALE}px`, height: `${height / TEXT_SCALE}px`, transform: `scale(${TEXT_SCALE})` }"
          @wheel="onWheel"
        >
          <StudioMarkdown
            :headingOffset="1"
            :text="parts.body"
          />
        </div>
        <div
          aria-label="Resize the note"
          class="absolute right-0 bottom-0 flex cursor-nwse-resize touch-none items-center justify-center rounded-tl-sm bg-inverted text-inverted opacity-0 group-hover:opacity-100"
          data-note-corner
          role="separator"
          :style="{ width: `${20 / scale}px`, height: `${20 / scale}px` }"
          @pointerdown="onCornerDown"
          @pointermove="onCornerMove"
          @pointerup="onCornerUp"
          @pointercancel="onCornerUp"
        >
          <UIcon
            name="i-lucide-move-diagonal-2"
            :style="{ width: `${12 / scale}px`, height: `${12 / scale}px` }"
          />
        </div>
      </div>
    </div>
  </UContextMenu>
</template>
