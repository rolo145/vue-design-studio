<script setup lang="ts">
import type { SystemOverview } from "../../../shared/overview";

const { data: overview } = useFetch<SystemOverview>("/api/system-overview");
</script>

<template>
  <section class="space-y-4">
    <h2 class="text-xl font-semibold text-highlighted">
      Where it's used
    </h2>
    <ul
      v-if="overview?.usedIn.length"
      class="divide-y divide-default rounded-lg border border-default"
    >
      <li
        v-for="usage in overview.usedIn"
        :key="usage.folder"
      >
        <NuxtLink
          class="flex items-center justify-between p-4 hover:bg-muted"
          :to="`/designs/${encodeURIComponent(usage.folder)}`"
        >
          <span class="font-medium text-highlighted">{{ usage.folder }}</span>
          <span class="text-sm text-muted">
            {{ usage.screens === 1 ? "1 screen" : `${usage.screens} screens` }}
          </span>
        </NuxtLink>
      </li>
    </ul>
    <p
      v-else
      class="text-muted"
    >
      No design uses this system yet.
    </p>
  </section>
</template>
