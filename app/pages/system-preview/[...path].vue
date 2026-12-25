<script setup lang="ts">
// Only the design system's stylesheet, never the studio's; this page's own texts use plain scoped CSS.
// Taken as text and put into this page alone: imported as CSS, the dev server would add it to every page's HTML,
// and the system's styles would leak into the studio's own interface.
import systemStyles from "#system-styles-inline";
import { parseSystemPreviewPath } from "../../../shared/systemMenu";

definePageMeta({ layout: false });
useHead({ style: [{ key: "system-styles", innerHTML: systemStyles }] });

// /system-preview/examples/<Component> or /system-preview/foundations/<slug>, shown in a SystemFrame.
const route = useRoute();
const page = computed(() => parseSystemPreviewPath([route.params.path].flat().filter(Boolean).map(String)));

const content = computed(() => {
  const loader = page.value?.kind === "examples" ?
    findExamplesLoader(page.value.name) :
    page.value?.kind === "foundation" ? findFoundationLoader(page.value.slug) : undefined;
  return loader ? defineAsyncComponent(loader) : null;
});

// The frame in the studio takes the height of what is drawn here. Measured on the app root, not the document,
// whose height never drops below the frame's own and so would never let the frame shrink.
const root = () => document.getElementById("__nuxt");
function reportHeight() {
  window.parent.postMessage({ type: "system-preview:height", height: root()?.offsetHeight ?? 0 }, location.origin);
}
useResizeObserver(root, reportHeight);
onMounted(reportHeight);
</script>

<template>
  <NuxtErrorBoundary>
    <div class="system-preview">
      <component
        :is="content"
        v-if="content"
      />
      <p
        v-else
        class="system-preview-message"
      >
        Nothing to show at {{ route.path }}
      </p>
    </div>

    <template #error="{ error }">
      <p class="system-preview-message system-preview-error">
        This cannot be displayed: {{ error.message }}
      </p>
    </template>
  </NuxtErrorBoundary>
</template>

<style scoped>
.system-preview {
  display: flex;
  flex-direction: column;
  gap: 32px;
  /* Room around the content, so it does not touch the frame's edge. */
  padding: 32px;
}

.system-preview-message {
  margin: 0;
  padding: 16px 0;
  font: 14px/1.5 system-ui, sans-serif;
  color: #737373;
}

.system-preview-error {
  color: #dc2626;
}
</style>
