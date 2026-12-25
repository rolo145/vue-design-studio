<script setup lang="ts">
import type { SystemEntry } from "../../../shared/systemDocs";

defineProps<{ entry: SystemEntry; indent: string }>();
</script>

<template>
  <ULink
    activeClass="bg-elevated text-highlighted"
    class="flex items-center justify-between rounded-md py-1.5 pr-2 text-sm"
    :class="indent"
    exact
    :to="`/system/${encodeURIComponent(entry.name)}`"
  >
    <span class="truncate">{{ entry.name }}</span>
    <span class="flex shrink-0 items-center gap-1">
      <span
        v-for="tag in entry.tags"
        :key="tag"
        class="rounded-sm bg-elevated px-1 text-[0.6875rem] text-muted"
      >{{ tag }}</span>
      <span
        v-if="!entry.hasDoc"
        class="text-xs text-dimmed"
      >no docs</span>
    </span>
  </ULink>
</template>
