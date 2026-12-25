<script setup lang="ts">
import type { SystemMenu } from "../../../shared/systemMenu";

const { data: menu } = useFetch<SystemMenu>("/api/system");
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-12 p-10">
    <header class="space-y-2">
      <h1 class="text-3xl font-semibold text-highlighted">
        Design system
      </h1>
      <p class="text-muted">
        What the agent follows, what it builds with and where it is used.
      </p>
    </header>

    <SystemSummary />

    <section class="space-y-4">
      <h2 class="text-xl font-semibold text-highlighted">
        Rules
      </h2>
      <div
        v-if="menu?.guides.length"
        class="grid grid-cols-2 gap-4"
      >
        <NuxtLink
          v-for="guide in menu.guides"
          :key="guide.slug"
          class="flex items-center justify-between gap-4 rounded-lg border border-default p-4 hover:bg-muted"
          :to="`/system/guides/${encodeURIComponent(guide.slug)}`"
        >
          <span class="font-medium text-highlighted">{{ guide.title }}</span>
          <code class="truncate text-xs text-muted">{{ guide.file }}</code>
        </NuxtLink>
      </div>
      <p
        v-else
        class="text-muted"
      >
        No guides yet. Ask the agent to add a rule.
      </p>
      <p class="text-sm text-muted">
        The agent reads these before it builds a screen.
      </p>
    </section>

    <section class="space-y-4">
      <h2 class="text-xl font-semibold text-highlighted">
        Foundations
      </h2>
      <div class="grid grid-cols-3 gap-4">
        <NuxtLink
          v-for="page in menu?.foundations ?? []"
          :key="page.slug"
          class="rounded-lg border border-default p-4 font-medium text-highlighted hover:bg-muted"
          :to="`/system/foundations/${encodeURIComponent(page.slug)}`"
        >
          {{ page.label }}
        </NuxtLink>
      </div>
    </section>

    <SystemUsage />
  </main>
</template>
