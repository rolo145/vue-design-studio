<script setup lang="ts">
import { SCREEN_STATUSES, STATUS_LABELS, type ScreenStatus } from "../../../shared/screenStatus";
import type { ScreenChange } from "../../../shared/seen";

const props = defineProps<{
  canvas: string;
  frame: Frame;
  live: boolean;
  active: boolean;
  focused: boolean;
  origin: string | null;
  change: ScreenChange | null;
  // Null when the screen cannot have a status: it is not in a numbered round.
  status: ScreenStatus | null | undefined;
  zoom: number;
  interacting: boolean;
  // Open comments per state of the screen, shown on the state switch.
  stateComments: Record<string, number>;
}>();

const emit = defineEmits<{
  "move-start": [];
  move: [dx: number, dy: number];
  "move-end": [];
  focus: [frameId: string];
  open: [frameId: string];
  status: [screen: string, status: ScreenStatus | null];
  scroll: [];
  loaded: [];
  states: [screen: string, states: string[], current: string | null];
  delete: [screen: string];
  "add-note": [screen: string];
}>();

const STATUS_ICONS: Record<ScreenStatus, string> = {
  chosen: "i-lucide-check",
  approved: "i-lucide-check-check",
  rejected: "i-lucide-ban",
};
const statusItems = computed(() => [
  SCREEN_STATUSES.map((status) => ({
    label: STATUS_LABELS[status],
    icon: STATUS_ICONS[status],
    type: "checkbox" as const,
    checked: props.status === status,
    onSelect: () => emit("status", props.frame.screen, props.status === status ? null : status),
  })),
  ...(props.status ? [[{ label: "Clear status", onSelect: () => emit("status", props.frame.screen, null) }]] : []),
]);
// Rejected screens fade out on the board and do not load, except while the designer is using one.
const dimmed = computed(() => props.status === "rejected" && !props.active);
const STATUS_BADGES: Record<ScreenStatus, string> = {
  chosen: "ring-1 ring-inset ring-accented text-highlighted",
  approved: "bg-success/10 text-success",
  rejected: "bg-elevated text-muted",
};
const outline = computed(() => {
  if (props.active || props.focused) {
    return "outline-4";
  }
  if (props.status === "approved") {
    return "outline-2 outline-success";
  }
  return props.change ? "outline-2" : "outline-1 outline-default";
});

const iframe = useTemplateRef<HTMLIFrameElement>("iframe");

// The screen's states, as a switch in the header, so none is hidden in a frame of its own.
const screenStates = useScreenStates(iframe);
const showStates = computed(() => props.live && !dimmed.value && screenStates.states.value.length > 1);
// The board shows each comment in the state it was left in.
watch([screenStates.states, screenStates.current, showStates], () => {
  emit("states", props.frame.screen, showStates.value ? screenStates.states.value : [], screenStates.current.value);
}, { immediate: true });

const scale = computed(() => labelScale(props.zoom));

// The states as buttons while they fit in the header beside the name and the actions; otherwise one compact
// switch (previous, the state and its number, next) whose menu lists them all. Widths at the header's 13px.
let measure: CanvasRenderingContext2D | null = null;

function textWidth(text: string): number {
  measure ??= document.createElement("canvas").getContext("2d");
  if (!measure) {
    return text.length * 7;
  }
  measure.font = `500 13px ${getComputedStyle(document.body).fontFamily}`;
  return measure.measureText(text).width;
}

const statesFit = computed(() => {
  const states = screenStates.states.value;
  const chips = states.reduce((sum, state) => sum + textWidth(state) + 14 + (props.stateComments[state] ? 22 : 0), 0);
  const name = textWidth(screenName.value) + (props.origin ? textWidth(`← ${originLabel.value}`) + 8 : 0) + (props.change ? 13 : 0);
  return name + 12 + chips + 150 <= props.frame.width * scale.value;
});
const stateIndex = computed(() => screenStates.current.value ? screenStates.states.value.indexOf(screenStates.current.value) : -1);
const stateItems = computed(() => [screenStates.states.value.map((state) => ({
  label: props.stateComments[state] ? `${state} (${props.stateComments[state]} open)` : state,
  type: "checkbox" as const,
  checked: state === screenStates.current.value,
  onSelect: () => screenStates.show(state),
}))]);

// Open comments in the states not shown, so the compact switch still says where they are.
const otherStateComments = computed(() => Object.entries(props.stateComments)
  .filter(([state]) => state !== screenStates.current.value)
  .reduce((sum, [, count]) => sum + count, 0));

function stepState(by: number) {
  const states = screenStates.states.value;
  const next = states[(Math.max(stateIndex.value, 0) + by + states.length) % states.length];
  if (next) {
    screenStates.show(next);
  }
}

const src = computed(() => `/preview/${encodePath(props.canvas)}/${encodePath(props.frame.screen)}`);

// The round's title stands above its frames, so the header names only the screen.
const screenName = computed(() => props.frame.screen.split("/").pop() ?? props.frame.screen);

// The source's round is named only when it is not this frame's round.
const originLabel = computed(() => {
  if (!props.origin) {
    return "";
  }
  const sameRound = props.origin.split("/").slice(0, -1).join("/") === props.frame.screen.split("/").slice(0, -1).join("/");
  return sameRound ? props.origin.split("/").pop() ?? "" : props.origin;
});

let last: { x: number; y: number } | null = null;

// Only the left button moves a frame; the middle button and others go on to the board, which pans.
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

const { copyLinkItem, exportItem } = useScreenActions(() => props.canvas, () => props.frame.screen);

// Open is one click away; the rarer actions sit in the ⋯ menu: Add note first, Delete last and apart.
const moreItems = computed(() => [
  [{ label: "Add note", icon: "i-lucide-sticky-note", onSelect: () => emit("add-note", props.frame.screen) }],
  [
    { label: "Present", icon: "i-lucide-presentation", onSelect: () => openPresenter(props.canvas, props.frame.screen) },
    copyLinkItem,
    exportItem.value,
  ],
  [{ label: "Delete", icon: "i-lucide-trash-2", color: "error" as const, onSelect: () => emit("delete", props.frame.screen) }],
]);

// A right click on the frame opens Open, its status and the ⋯ menu's actions at the pointer.
const contextItems = computed(() => [
  [{ label: "Open", icon: "i-lucide-maximize-2", onSelect: () => emit("open", props.frame.screen) }],
  ...(props.status !== undefined ? [[{ label: "Status", icon: "i-lucide-flag", children: statusItems.value }]] : []),
  ...moreItems.value,
]);

// The comment pins follow the scroll of the page in the frame.
let stopScroll: (() => void) | null = null;

function onIframeLoad() {
  emit("loaded");
  stopScroll?.();
  stopScroll = iframe.value ? trackFrameScroll(iframe.value, () => emit("scroll")) : null;
  emit("scroll");
}

onBeforeUnmount(() => stopScroll?.());

watch(() => props.active, async (active) => {
  if (active) {
    await nextTick();
    iframe.value?.contentWindow?.focus();
  }
});
</script>

<template>
  <UContextMenu
    :items="contextItems"
    :modal="false"
  >
    <div
      class="absolute"
      :style="{ left: `${frame.x}px`, top: `${frame.y}px`, width: `${frame.width}px`, height: `${frame.height}px` }"
    >
      <div
        class="absolute bottom-full left-0 flex w-full cursor-grab touch-none items-center font-medium text-muted select-none active:cursor-grabbing"
        :style="{ fontSize: `${13 / scale}px`, height: `${30 / scale}px` }"
        data-frame-header
        @pointerdown="onHeaderDown"
        @pointermove="onHeaderMove"
        @pointerup="onHeaderUp"
        @pointercancel="onHeaderUp"
      >
        <span
          v-if="change"
          class="shrink-0 rounded-full bg-primary"
          :aria-label="change === 'new' ? 'New' : 'Changed'"
          :style="{ width: `${7 / scale}px`, height: `${7 / scale}px`, marginRight: `${6 / scale}px` }"
          :title="change === 'new' ? 'New' : 'Changed'"
        />
        <span
          class="min-w-0 truncate"
          :class="{ 'line-through': status === 'rejected', 'shrink-0': showStates }"
          :title="frame.screen"
        >{{ screenName }}</span>
        <button
          v-if="origin"
          class="shrink-0 cursor-pointer text-dimmed hover:text-highlighted"
          :style="{ marginLeft: `${8 / scale}px` }"
          :title="`From ${origin}`"
          type="button"
          @click="emit('focus', origin)"
          @pointerdown.stop
        >← {{ originLabel }}</button>
        <span
          v-if="showStates && !statesFit"
          aria-label="States"
          class="flex min-w-0 shrink items-center"
          role="group"
          :style="{ gap: `${2 / scale}px`, marginLeft: `${12 / scale}px` }"
        >
          <button
            aria-label="Previous state"
            class="flex shrink-0 cursor-pointer items-center rounded-md text-dimmed hover:text-highlighted"
            type="button"
            @click="stepState(-1)"
            @pointerdown.stop
          >
            <UIcon
              name="i-lucide-chevron-left"
              :style="{ width: `${14 / scale}px`, height: `${14 / scale}px` }"
            />
          </button>
          <UDropdownMenu
            :content="{ align: 'start' }"
            :items="stateItems"
            :modal="false"
          >
            <button
              class="flex min-w-0 cursor-pointer items-center rounded-md bg-accented text-highlighted"
              :style="{ gap: `${4 / scale}px`, padding: `0 ${6 / scale}px` }"
              type="button"
              @pointerdown.stop
            >
              <span class="truncate">{{ screenStates.current.value }}</span>
              <span class="shrink-0 text-muted tabular-nums">{{ stateIndex + 1 }}/{{ screenStates.states.value.length }}</span>
              <span
                v-if="otherStateComments"
                class="inline-flex shrink-0 items-center justify-center rounded-full bg-inverted text-inverted tabular-nums"
                :aria-label="`${otherStateComments} open comments in other states`"
                :style="{ minWidth: `${14 / scale}px`, height: `${14 / scale}px`, padding: `0 ${3 / scale}px`, fontSize: `${10 / scale}px` }"
              >{{ otherStateComments }}</span>
              <UIcon
                name="i-lucide-chevron-down"
                class="shrink-0"
                :style="{ width: `${12 / scale}px`, height: `${12 / scale}px` }"
              />
            </button>
          </UDropdownMenu>
          <button
            aria-label="Next state"
            class="flex shrink-0 cursor-pointer items-center rounded-md text-dimmed hover:text-highlighted"
            type="button"
            @click="stepState(1)"
            @pointerdown.stop
          >
            <UIcon
              name="i-lucide-chevron-right"
              :style="{ width: `${14 / scale}px`, height: `${14 / scale}px` }"
            />
          </button>
        </span>
        <span
          v-if="showStates && statesFit"
          aria-label="States"
          class="flex min-w-0 shrink items-center overflow-x-auto"
          role="group"
          :style="{ gap: `${2 / scale}px`, marginLeft: `${12 / scale}px` }"
        >
          <button
            v-for="state in screenStates.states.value"
            :key="state"
            :aria-pressed="state === screenStates.current.value"
            class="shrink-0 cursor-pointer rounded-md whitespace-nowrap"
            :class="state === screenStates.current.value ? 'bg-accented text-highlighted' : 'text-dimmed hover:text-highlighted'"
            :style="{ padding: `0 ${6 / scale}px` }"
            type="button"
            @click="screenStates.show(state)"
            @pointerdown.stop
          >{{ state }}<span
            v-if="stateComments[state] && state !== screenStates.current.value"
            class="inline-flex items-center justify-center rounded-full bg-inverted align-middle text-inverted tabular-nums"
            :aria-label="`${stateComments[state]} open comments`"
            :style="{ minWidth: `${14 / scale}px`, height: `${14 / scale}px`, marginLeft: `${4 / scale}px`, padding: `0 ${3 / scale}px`, fontSize: `${10 / scale}px` }"
          >{{ stateComments[state] }}</span></button>
        </span>
        <span class="flex-1" />
        <span
          class="flex shrink-0 items-center"
          :style="{ gap: `${8 / scale}px` }"
        >
          <UDropdownMenu
            v-if="status !== undefined"
            :content="{ align: 'end' }"
            :items="statusItems"
            :modal="false"
          >
            <button
              class="flex cursor-pointer items-center rounded-md"
              :class="status ? STATUS_BADGES[status] : 'hover:text-highlighted'"
              :aria-label="`Status: ${status ? STATUS_LABELS[status] : 'none'}`"
              :style="{ gap: `${3 / scale}px`, padding: status ? `0 ${6 / scale}px` : '0' }"
              type="button"
              @pointerdown.stop
            >
              <UIcon
                v-if="!status"
                name="i-lucide-plus"
                :style="{ width: `${13 / scale}px`, height: `${13 / scale}px` }"
              />
              {{ status ? STATUS_LABELS[status] : "Status" }}
              <UIcon
                v-if="status"
                name="i-lucide-chevron-down"
                :style="{ width: `${12 / scale}px`, height: `${12 / scale}px` }"
              />
            </button>
          </UDropdownMenu>
          <UTooltip text="Open">
            <button
              aria-label="Open"
              class="flex cursor-pointer items-center hover:text-highlighted"
              type="button"
              @click="emit('open', frame.screen)"
              @pointerdown.stop
            >
              <UIcon
                name="i-lucide-maximize-2"
                :style="{ width: `${15 / scale}px`, height: `${15 / scale}px` }"
              />
            </button>
          </UTooltip>
          <UDropdownMenu
            :content="{ align: 'end' }"
            :items="moreItems"
            :modal="false"
          >
            <button
              aria-label="More"
              class="flex cursor-pointer items-center hover:text-highlighted"
              type="button"
              @pointerdown.stop
            >
              <UIcon
                name="i-lucide-ellipsis"
                :style="{ width: `${15 / scale}px`, height: `${15 / scale}px` }"
              />
            </button>
          </UDropdownMenu>
        </span>
      </div>

      <div
        class="relative size-full overflow-hidden bg-default outline-primary transition-opacity"
        :class="[
          outline,
          { 'opacity-40': dimmed },
        ]"
      >
        <iframe
          v-if="live && !dimmed"
          ref="iframe"
          class="size-full border-0"
          :class="{ 'pointer-events-none': interacting }"
          :data-frame-iframe="frame.screen"
          :src="src"
          :title="frame.screen"
          @load="onIframeLoad"
        />
        <div
          v-else
          class="flex size-full items-center justify-center bg-elevated text-muted"
          :style="{ fontSize: `${13 / scale}px` }"
        >
          {{ dimmed ? "Rejected · click to load" : screenName }}
        </div>

        <div
          v-if="!active"
          class="absolute inset-0 cursor-pointer"
          :data-frame-overlay="frame.screen"
        />
      </div>
    </div>
  </UContextMenu>
</template>
