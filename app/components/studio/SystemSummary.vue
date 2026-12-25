<script setup lang="ts">
import type { SystemOverview } from "../../../shared/overview";

const { data: overview } = useFetch<SystemOverview>("/api/system-overview");

const stats = computed(() => [
  { label: "Components", value: overview.value?.components ?? 0 },
  { label: "Documented", value: overview.value?.documented ?? 0 },
]);
</script>

<template>
  <section class="grid grid-cols-2 gap-4">
    <div
      v-for="stat in stats"
      :key="stat.label"
      class="rounded-lg border border-default p-4"
    >
      <p class="text-3xl font-semibold text-highlighted">
        {{ stat.value }}
      </p>
      <p class="text-sm text-muted">
        {{ stat.label }}
      </p>
    </div>
  </section>
</template>
