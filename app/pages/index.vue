<script setup lang="ts">
import type { HomeData } from "../../shared/overview";

const MAX_RECENT = 8;

const { data: home } = await useFetch<HomeData>("/api/home");

const recent = computed(() => home.value?.recent.slice(0, MAX_RECENT) ?? []);

// A studio started on the home page goes on with the canvas worked on last.
const { tree, loaded } = useDesignTree();
const { reopen } = useLastCanvas();
let decided = false;
watch(loaded, (ready) => {
  if (!ready || decided) {
    return;
  }
  decided = true;
  const path = reopen(tree.value);
  if (path) {
    void navigateTo(`/designs/${encodePath(path)}`, { replace: true });
  }
}, { immediate: true });
</script>

<template>
  <div class="h-full overflow-y-auto">
    <div class="mx-auto max-w-2xl px-8 py-20">
      <h1 class="text-4xl font-semibold tracking-tight text-highlighted">
        Recent
      </h1>

      <div
        v-if="recent.length > 0"
        class="mt-10 border-t border-inverted"
      >
        <NuxtLink
          v-for="item in recent"
          :key="item.path"
          class="flex items-baseline justify-between border-b border-default py-5 hover:bg-muted"
          :to="`/designs/${encodePath(item.path)}`"
        >
          <span>
            <span class="block text-lg text-highlighted">{{ item.path.replaceAll("/", " / ") }}</span>
            <span
              v-if="item.round"
              class="block text-sm text-muted"
            >{{ item.round }}</span>
          </span>
          <span class="text-sm text-muted">{{ timeAgo(item.updatedAt) }}</span>
        </NuxtLink>
      </div>
      <p
        v-else
        class="mt-10 border-t border-inverted py-5 text-muted"
      >
        No designs yet. Tell the agent what you want to design.
      </p>

      <NuxtLink
        class="mt-8 inline-flex items-center gap-1 text-sm text-highlighted hover:underline"
        to="/system"
      >
        Design system
        <UIcon
          class="size-4"
          name="i-lucide-arrow-right"
        />
      </NuxtLink>
    </div>
  </div>
</template>
