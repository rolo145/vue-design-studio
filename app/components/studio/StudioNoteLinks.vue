<script setup lang="ts">
import type { Frame, NotePlace, Size } from "../../../shared/board";

// A thin dashed line from a frame to its note, wherever the note stands, so it is clear which screen it explains.
// `notes` are the screens' notes with the screen each belongs to.
const props = defineProps<{ frames: Frame[]; notes: { place: NotePlace; screen: string }[]; size: Size; zoom: number }>();

const lines = computed(() => props.notes.flatMap(({ place, screen }) => {
  const frame = props.frames.find((candidate) => candidate.screen === screen);
  if (!frame) {
    return [];
  }
  const right = place.x >= frame.x + frame.width / 2;
  return [{
    key: place.note,
    from: { x: right ? frame.x + frame.width : frame.x, y: frame.y + frame.height / 2 },
    to: { x: right ? place.x : place.x + (place.width ?? props.size.width), y: place.y + (place.height ?? props.size.height) / 2 },
  }];
}));

const stroke = computed(() => 1.5 / props.zoom);
</script>

<template>
  <svg
    v-for="line in lines"
    :key="line.key"
    aria-hidden="true"
    class="pointer-events-none absolute top-0 left-0 overflow-visible text-dimmed"
    height="1"
    width="1"
  >
    <line
      stroke="currentColor"
      :stroke-dasharray="`${6 * stroke} ${6 * stroke}`"
      :stroke-width="stroke"
      :x1="line.from.x"
      :x2="line.to.x"
      :y1="line.from.y"
      :y2="line.to.y"
    />
    <circle
      :cx="line.from.x"
      :cy="line.from.y"
      fill="currentColor"
      :r="4 * stroke"
    />
  </svg>
</template>
