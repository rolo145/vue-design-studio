<script setup lang="ts">
import type { SystemEntry } from "../../../shared/systemDocs";
import { groupComponents, menuGroupOf, type ComponentOrder } from "../../../shared/systemMenu";

const props = defineProps<{ components: SystemEntry[]; current: string; order?: ComponentOrder }>();

// Folder groups start collapsed; the one holding the open component unfolds.
const opened = useLocalStorage<Record<string, boolean>>("studio-subnav-open-component-groups", {});

const menu = computed(() => groupComponents(props.components, props.order));

function toggle(label: string) {
  opened.value = { ...opened.value, [label]: !opened.value[label] };
}

watch(() => menuGroupOf(props.components, props.current, props.order), (group) => {
  if (group && !opened.value[group]) {
    opened.value = { ...opened.value, [group]: true };
  }
}, { immediate: true });
</script>

<template>
  <div class="flex flex-col gap-1">
    <p
      v-if="components.length === 0"
      class="py-1 pr-2 pl-7 text-sm text-muted"
    >
      No components yet.
    </p>

    <SystemComponentLink
      v-for="entry in menu.ungrouped"
      :key="entry.name"
      :entry="entry"
      indent="pl-7"
    />

    <div
      v-for="group in menu.groups"
      :key="group.label"
      class="flex flex-col gap-1"
    >
      <button
        :aria-expanded="Boolean(opened[group.label])"
        class="flex items-center gap-1 rounded-md py-1.5 pr-2 pl-5 text-sm text-toned hover:text-highlighted"
        type="button"
        @click="toggle(group.label)"
      >
        <UIcon
          class="size-3.5 shrink-0 transition-transform"
          :class="{ '-rotate-90': !opened[group.label] }"
          name="i-lucide-chevron-down"
        />
        <span class="truncate">{{ group.label }}</span>
        <span class="ml-auto text-xs text-dimmed">{{ group.items.length }}</span>
      </button>
      <template v-if="opened[group.label]">
        <SystemComponentLink
          v-for="entry in group.items"
          :key="entry.name"
          :entry="entry"
          indent="pl-10"
        />
      </template>
    </div>
  </div>
</template>
