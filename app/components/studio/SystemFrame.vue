<script setup lang="ts">
import { SYSTEM_FRAME_MIN_HEIGHT } from "../../../shared/systemMenu";

// System content (component examples, a foundation page) in a document of its own,
// so it gets only the design system's stylesheet and none of the studio's.
defineProps<{ src: string; title: string }>();

const frame = useTemplateRef<HTMLIFrameElement>("frame");
const height = ref(SYSTEM_FRAME_MIN_HEIGHT);

useEventListener(window, "message", (event: MessageEvent) => {
  if (event.origin !== location.origin || event.source !== frame.value?.contentWindow) return;
  if (event.data?.type === "system-preview:height" && typeof event.data.height === "number") {
    height.value = Math.max(SYSTEM_FRAME_MIN_HEIGHT, Math.ceil(event.data.height));
  }
});
</script>

<template>
  <!-- The border is on the wrapper: on the iframe it would take 2px of the content's height and add a scrollbar. -->
  <div class="overflow-hidden rounded-lg border border-default">
    <iframe
      ref="frame"
      class="block w-full border-0"
      :src="src"
      :style="{ height: `${height}px` }"
      :title="title"
    />
  </div>
</template>
