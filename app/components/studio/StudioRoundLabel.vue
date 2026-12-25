<script setup lang="ts">
const props = defineProps<{
  title: string;
  description: string;
  invalid: boolean;
  x: number;
  y: number;
  zoom: number;
}>();

// Header (30) + 2 sit between the label and the frame; at the cap the whole label fits the 200 px gap.
const scale = computed(() => labelScale(props.zoom));
</script>

<template>
  <div
    class="pointer-events-none absolute z-10"
    :style="{
      left: `${x}px`,
      top: `${y - 32 / scale}px`,
      transform: 'translateY(-100%)',
      width: '1440px',
    }"
    data-round-label
  >
    <div
      class="flex items-baseline"
      :style="{ gap: `${10 / scale}px` }"
    >
      <span
        class="truncate font-semibold text-highlighted"
        :style="{ fontSize: `${17 / scale}px`, lineHeight: 1.2 }"
      >{{ title }}</span>
      <span
        v-if="invalid"
        class="shrink-0 text-error"
        :style="{ fontSize: `${12 / scale}px`, lineHeight: 1.2 }"
      >Invalid round.json</span>
    </div>
    <p
      v-if="description"
      class="truncate text-muted"
      :style="{ fontSize: `${12 / scale}px`, lineHeight: 1.2 }"
    >
      {{ description }}
    </p>
  </div>
</template>
