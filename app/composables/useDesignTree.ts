import type { DesignNode } from "../../shared/designTree";

const POLL_INTERVAL_MS = 2000;

export const useDesignTree = createSharedComposable(() => {
  const tree = ref<DesignNode[]>([]);
  const loaded = ref(false);

  async function refresh() {
    try {
      tree.value = await $fetch<DesignNode[]>("/api/designs");
      loaded.value = true;
    } catch {
      // The next refresh tries again.
    }
  }

  useIntervalFn(refresh, POLL_INTERVAL_MS, { immediateCallback: true });

  return { tree, loaded, refresh };
});
