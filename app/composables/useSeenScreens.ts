import type { DesignRound } from "../../shared/designTree";
import { markSeen, screenChanges, type Seen } from "../../shared/seen";

// Which screens on a canvas changed since the designer last looked at them. Kept per browser.
export function useSeenScreens(canvas: Ref<string>, rounds: Ref<DesignRound[]>) {
  const store = useLocalStorage<Record<string, Seen>>("studio-seen-screens", {});
  const modified = computed(() => Object.assign({}, ...rounds.value.map((round) => round.modified)) as Record<string, number>);

  function save(record: Seen) {
    store.value = { ...store.value, [canvas.value]: record };
  }

  // The first time a canvas is shown, everything on it counts as seen.
  watch(modified, (times) => {
    if (!store.value[canvas.value] && Object.keys(times).length > 0) {
      save(markSeen(times, undefined, Object.keys(times)));
    }
  }, { immediate: true });

  const changes = computed(() => screenChanges(modified.value, store.value[canvas.value]));

  function seen(screens: string[]) {
    if (screens.some((screen) => changes.value[screen])) {
      save(markSeen(modified.value, store.value[canvas.value], screens));
    }
  }

  return { changes, seen };
}
