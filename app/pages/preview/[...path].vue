<script setup lang="ts">
// Only the design system's stylesheet, never the studio's; this page's own texts use plain scoped CSS.
// Taken as text and put into this page alone: imported as CSS, the dev server would add it to every page's HTML,
// and the system's styles would leak into the studio's own interface.
import systemStyles from "#system-styles-inline";

definePageMeta({ layout: false });
useHead({ style: [{ key: "system-styles", innerHTML: systemStyles }] });

const route = useRoute();
const hasStylesheet = Boolean(useRuntimeConfig().public.systemStylesheet);
const path = computed(() => [route.params.path].flat().join("/"));

// In a window of its own this is presenter mode: the screen alone, with no studio around it and no way back.
useHead({ title: () => path.value });

const screenComponent = computed(() => {
  const loader = findScreenLoader(path.value);
  return loader ? defineAsyncComponent(loader) : null;
});

// The screen's states (defineOptions({ states })): the one in ?state= is shown, else the first. The studio shows
// them above the frame and switches them; the query keeps the state across a reload.
const states = ref<string[]>([]);
// The screen is drawn only once its states are known, so it starts in the right one: parts that read a prop
// only when they are created would otherwise keep the first state.
const statesRead = ref(false);

async function readStates() {
  const loader = findScreenLoader(path.value);
  const component = loader ? await loader().catch(() => null) : null;
  const listed = (component as { states?: unknown } | null)?.states;
  states.value = Array.isArray(listed) ? listed.filter((state): state is string => typeof state === "string") : [];
  statesRead.value = true;
}

watch(path, readStates, { immediate: true });
// Vue's hot update copies the changed options onto the same component, so a changed list is read again.
if (import.meta.hot) {
  import.meta.hot.on("vite:afterUpdate", () => readStates());
}

const state = computed(() => {
  const asked = [route.query.state].flat()[0];
  return typeof asked === "string" && states.value.includes(asked) ? asked : states.value[0] ?? null;
});

watch([states, state], () => {
  if (import.meta.client && window.parent !== window) {
    window.parent.postMessage({ type: "studio:states", states: [...states.value], current: state.value }, location.origin);
  }
}, { immediate: true });

function showState(shown: string) {
  navigateTo({ query: { ...route.query, state: shown } }, { replace: true });
}

useEventListener(window, "message", (event: MessageEvent) => {
  if (event.origin === location.origin && event.source === window.parent && event.data?.type === "studio:set-state") {
    showState(event.data.state);
  }
});

// Alone in a window (an exported file, Present) the page shows the states itself, at the top of the screen.
const standalone = ref(false);
onMounted(() => {
  standalone.value = window.parent === window;
});

// In the studio, Esc first closes an open dialog in the screen, and only then returns to the board.
useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (window.parent !== window && event.key === "Escape" && !document.querySelector("[role='dialog'][data-state='open']")) {
    window.parent.postMessage({ type: "studio:escape" }, location.origin);
  }
}, { capture: true });
</script>

<template>
  <p
    v-if="!hasStylesheet"
    class="preview-message"
  >
    This design has no stylesheet. Add system/styles.css or system/styles.scss.
  </p>
  <NuxtErrorBoundary v-else>
    <component
      :is="screenComponent"
      v-if="screenComponent && statesRead"
      v-bind="state ? { state } : {}"
    />
    <p
      v-else-if="!screenComponent"
      class="preview-message"
    >
      This screen cannot be displayed: {{ path }}
    </p>
    <nav
      v-if="standalone && states.length > 1"
      aria-label="States"
      class="preview-states"
    >
      <button
        v-for="item in states"
        :key="item"
        :aria-pressed="item === state"
        class="preview-state"
        :class="{ 'preview-state-current': item === state }"
        type="button"
        @click="showState(item)"
      >
        {{ item }}
      </button>
    </nav>

    <template #error="{ error }">
      <p class="preview-message preview-error">
        This screen cannot be displayed: {{ path }} ({{ error.message }})
      </p>
    </template>
  </NuxtErrorBoundary>
</template>

<style scoped>
/* Over the screen, not part of it: plain CSS in px, because the app sets its own root font size. */
.preview-states {
  position: fixed;
  top: 8px;
  left: 50%;
  z-index: 2147483000;
  display: flex;
  gap: 2px;
  max-width: calc(100vw - 32px);
  padding: 3px;
  overflow-x: auto;
  border-radius: 8px;
  background: rgb(23 23 23 / 88%);
  box-shadow: 0 2px 8px rgb(0 0 0 / 20%);
  transform: translateX(-50%);
}

.preview-state {
  flex-shrink: 0;
  padding: 3px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font: 500 12px/18px system-ui, sans-serif;
  color: #d4d4d4;
  white-space: nowrap;
  cursor: pointer;
}

.preview-state:hover {
  color: #fff;
}

.preview-state-current {
  background: #fff;
  color: #171717;
}

.preview-state-current:hover {
  color: #171717;
}

.preview-message {
  margin: 0;
  padding: 32px;
  font: 14px/1.5 system-ui, sans-serif;
  color: #737373;
}

.preview-error {
  color: #dc2626;
}
</style>
