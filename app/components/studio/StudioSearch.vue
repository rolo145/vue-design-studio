<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem } from "@nuxt/ui";
import { recentCanvases, SEARCH_MESSAGE, type SearchGroup, type SearchItem } from "../../../shared/search";

const GROUPS: SearchGroup[] = ["Pages", "Designs", "Design system"];

const open = useStudioSearch();
const searchTerm = ref("");
const { requestFocus } = useBoardFocus();

// Loaded when the palette opens, so it always lists what is on disk now.
const { data: items, refresh } = useFetch<SearchItem[]>("/api/search", { default: () => [], immediate: false });

watch(open, (value) => {
  if (value) {
    searchTerm.value = "";
    void refresh();
  }
});

function toggle() {
  open.value = !open.value;
}

// ⌘K on a Mac and Ctrl+K everywhere (meta_ alone is only ⌘ on a Mac).
defineShortcuts({ meta_k: toggle, ctrl_k: toggle });

useEventListener(window, "message", (event: MessageEvent) => {
  if (event.origin === window.location.origin && event.data?.type === SEARCH_MESSAGE) {
    open.value = true;
  }
});

function select(item: SearchItem) {
  open.value = false;
  void navigateTo(item.to);
  // A frame on the canvas already open: the address may not change, so ask the board directly.
  const frame = new URL(item.to, window.location.origin).searchParams.get("frame");
  if (frame) requestFocus(frame);
}

function toPaletteItem(item: SearchItem): CommandPaletteItem {
  return {
    id: item.id,
    label: item.label,
    suffix: item.suffix,
    description: item.description || undefined,
    icon: item.icon,
    onSelect: () => select(item),
  };
}

const groups = computed<CommandPaletteGroup<CommandPaletteItem>[]>(() => {
  if (!searchTerm.value.trim()) {
    const recent = recentCanvases(items.value);
    return [
      ...(recent.length ? [{ id: "recent", label: "Recent canvases", items: recent.map(toPaletteItem) }] : []),
      { id: "Pages", label: "Pages", items: items.value.filter((item) => item.group === "Pages").map(toPaletteItem) },
    ];
  }
  return GROUPS.map((group) => ({
    id: group,
    label: group,
    items: items.value.filter((item) => item.group === group).map(toPaletteItem),
  }));
});
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{ content: 'sm:max-w-2xl' }"
    title="Search"
    description="Search designs, screens, notes and the design system."
  >
    <template #content>
      <UCommandPalette
        v-model:searchTerm="searchTerm"
        class="h-[28rem]"
        close
        :fuse="{ resultLimit: 8, fuseOptions: { keys: ['label', 'suffix', 'description'] } }"
        :groups="groups"
        placeholder="Search designs and the design system…"
        @update:open="open = $event"
      >
        <template #empty>
          <p class="py-6 text-center text-sm text-muted">
            Nothing matches “{{ searchTerm }}”.
          </p>
        </template>
      </UCommandPalette>
    </template>
  </UModal>
</template>
