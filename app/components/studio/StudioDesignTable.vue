<script setup lang="ts">
import { designGroups } from "../../../shared/designFiles";
import type { DesignNode } from "../../../shared/designTree";

// The Designs page: a row per screen of the product (a top-level folder) that unfolds into its canvases, and the
// canvases that stand on their own. `unfold` opens one group, for a folder's own page.
const props = defineProps<{ tree: DesignNode[]; unfold?: string }>();

const folded = useLocalStorage<Record<string, boolean>>("studio-designs-folded", {});
const list = computed(() => designGroups(props.tree));

watch(() => props.unfold, (path) => {
  if (path && folded.value[path]) {
    folded.value = { ...folded.value, [path]: false };
  }
}, { immediate: true });

function toggle(path: string) {
  folded.value = { ...folded.value, [path]: !folded.value[path] };
}

const href = (path: string) => `/designs/${encodePath(path)}`;
const changed = (node: DesignNode) => (node.updatedAt > 0 ? timeAgo(node.updatedAt) : "");
const rounds = (node: DesignNode) => node.rounds.length;
const canvasesLabel = (count: number) => (count === 1 ? "1 canvas" : `${count} canvases`);

const columns = "grid grid-cols-[minmax(0,1fr)_6rem_6rem_9rem] items-center gap-4 px-2";
const cell = "text-sm text-muted tabular-nums";
</script>

<template>
  <div
    class="flex flex-col"
    role="table"
  >
    <div
      class="border-b border-default pb-2 text-xs font-medium text-muted"
      :class="columns"
      role="row"
    >
      <span role="columnheader">Name</span>
      <span role="columnheader">Rounds</span>
      <span role="columnheader">Screens</span>
      <span role="columnheader">Changed</span>
    </div>

    <NuxtLink
      v-for="canvas in list.canvases"
      :key="canvas.node.path"
      class="border-b border-default py-2 hover:bg-muted"
      :class="columns"
      role="row"
      :to="href(canvas.node.path)"
    >
      <span class="flex min-w-0 items-center gap-2 text-sm text-highlighted">
        <UIcon
          class="size-4 shrink-0 text-dimmed"
          name="i-lucide-layout-template"
        />
        <span class="truncate">{{ canvas.name }}</span>
      </span>
      <span :class="cell">{{ rounds(canvas.node) }}</span>
      <span :class="cell">{{ canvas.node.screens }}</span>
      <span :class="cell">{{ changed(canvas.node) }}</span>
    </NuxtLink>

    <template
      v-for="group in list.groups"
      :key="group.node.path"
    >
      <div
        class="border-b border-default py-1"
        :class="columns"
        role="row"
      >
        <span class="flex min-w-0 items-center gap-2">
          <UButton
            :aria-expanded="!folded[group.node.path]"
            class="min-w-0"
            color="neutral"
            :icon="folded[group.node.path] ? 'i-lucide-chevron-right' : 'i-lucide-chevron-down'"
            :label="group.node.name"
            :ui="{ leadingIcon: 'text-dimmed', label: 'truncate font-semibold text-highlighted' }"
            variant="ghost"
            @click="toggle(group.node.path)"
          />
          <span class="shrink-0 text-xs text-dimmed">{{ canvasesLabel(group.files.canvases.length) }}</span>
        </span>
        <span :class="cell">{{ group.files.canvases.reduce((sum, canvas) => sum + rounds(canvas.node), 0) }}</span>
        <span :class="cell">{{ group.node.screens }}</span>
        <span :class="cell">{{ changed(group.node) }}</span>
      </div>

      <template v-if="!folded[group.node.path]">
        <NuxtLink
          v-for="canvas in group.files.canvases"
          :key="canvas.node.path"
          class="border-b border-default py-2 hover:bg-muted"
          :class="columns"
          role="row"
          :to="href(canvas.node.path)"
        >
          <span class="flex min-w-0 items-center gap-2 pl-8 text-sm text-highlighted">
            <UIcon
              class="size-4 shrink-0 text-dimmed"
              name="i-lucide-layout-template"
            />
            <span class="truncate">{{ canvas.name }}</span>
          </span>
          <span :class="cell">{{ rounds(canvas.node) }}</span>
          <span :class="cell">{{ canvas.node.screens }}</span>
          <span :class="cell">{{ changed(canvas.node) }}</span>
        </NuxtLink>
        <NuxtLink
          v-for="doc in group.files.docs"
          :key="`doc-${doc.name}`"
          class="border-b border-default py-2 hover:bg-muted"
          :class="columns"
          role="row"
          :to="{ path: href(doc.path), query: { note: doc.name } }"
        >
          <span class="flex min-w-0 items-center gap-2 pl-8 text-sm text-highlighted">
            <UIcon
              class="size-4 shrink-0 text-dimmed"
              name="i-lucide-file-text"
            />
            <span class="truncate">{{ doc.name }}</span>
          </span>
        </NuxtLink>
      </template>
    </template>
  </div>
</template>
