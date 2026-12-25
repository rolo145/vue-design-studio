<script setup lang="ts">
import { foundationTitle } from "../../../shared/systemMenu";

// A foundation page of the design system: system/foundations/<slug>.vue in its own frame,
// with the rules from system/foundations/<slug>.md above it when there are any.
const props = defineProps<{ slug: string }>();

const exists = computed(() => Boolean(findFoundationLoader(props.slug)));
const title = computed(() => foundationTitle(props.slug));
const file = computed(() => `system/foundations/${props.slug}.vue`);

const text = ref("");
onMounted(async () => {
  text.value = await findFoundationTextLoader(props.slug)?.() ?? "";
});
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-10 p-10">
    <header class="flex items-baseline justify-between gap-4">
      <h1 class="text-3xl font-semibold text-highlighted">
        {{ title }}
      </h1>
      <code
        v-if="exists"
        class="text-xs text-muted"
      >{{ file }}</code>
    </header>

    <StudioMarkdown
      v-if="text"
      :text="text"
    />

    <SystemFrame
      v-if="exists"
      :src="`/system-preview/foundations/${encodeURIComponent(slug)}`"
      :title="title"
    />
    <p
      v-else
      class="text-muted"
    >
      There is no foundation page called {{ slug }}.
    </p>
  </main>
</template>
