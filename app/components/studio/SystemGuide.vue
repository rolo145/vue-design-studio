<script setup lang="ts">
const props = defineProps<{ slug: string }>();

const text = ref("");
const missing = ref(false);
const file = computed(() => `system/${props.slug}.md`);

onMounted(async () => {
  const loader = findGuideLoader(props.slug);
  if (loader) {
    text.value = await loader();
  } else {
    missing.value = true;
  }
});
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-6 p-10">
    <code class="text-xs text-muted">{{ file }}</code>
    <StudioMarkdown
      v-if="text"
      :text="text"
    />
    <p
      v-else-if="missing"
      class="text-muted"
    >
      There is no guide at {{ file }}.
    </p>
  </main>
</template>
