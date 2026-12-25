import type { Ref } from "vue";

// The states a screen in an iframe lists (defineOptions({ states })), and which one it shows.
// The preview page tells the studio; the studio switches it back with studio:set-state.
export function useScreenStates(iframe: Readonly<Ref<HTMLIFrameElement | null>>) {
  const states = ref<string[]>([]);
  const current = ref<string | null>(null);

  useEventListener(window, "message", (event: MessageEvent) => {
    if (event.origin !== location.origin || event.data?.type !== "studio:states") {
      return;
    }
    if (!iframe.value || event.source !== iframe.value.contentWindow) {
      return;
    }
    states.value = Array.isArray(event.data.states) ? event.data.states : [];
    current.value = typeof event.data.current === "string" ? event.data.current : null;
  });

  function show(state: string) {
    current.value = state;
    iframe.value?.contentWindow?.postMessage({ type: "studio:set-state", state }, location.origin);
  }

  return { states, current, show };
}
