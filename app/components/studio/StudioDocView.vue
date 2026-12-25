<script setup lang="ts">
const POLL_INTERVAL_MS = 2000;

// A markdown doc of a design, shown in place of the board.
const props = defineProps<{ path: string; name: string }>();

const text = ref("");
const missing = ref(false);
const loaded = ref(false);

const notePath = computed(() => encodePath(`${props.path}/${props.name}`));

async function refresh() {
  const requested = notePath.value;
  try {
    const result = await $fetch<{ text: string }>(`/api/notes/${requested}`);
    if (requested === notePath.value) {
      text.value = result.text;
      missing.value = false;
      loaded.value = true;
    }
  } catch (error) {
    if (requested === notePath.value && (error as { statusCode?: number }).statusCode === 404) {
      missing.value = true;
      loaded.value = true;
    }
  }
}

watch(notePath, () => {
  text.value = "";
  missing.value = false;
  loaded.value = false;
  void refresh();
});

useIntervalFn(refresh, POLL_INTERVAL_MS, { immediateCallback: true });
</script>

<template>
  <div class="h-full overflow-y-auto bg-muted">
    <div
      :aria-label="name"
      class="mx-auto my-10 max-w-3xl rounded-lg border border-default bg-default px-12 py-10"
      role="document"
    >
      <p
        v-if="missing"
        class="text-muted"
      >
        This doc no longer exists.
      </p>
      <StudioMarkdown
        v-else-if="loaded"
        :text="text"
      />
    </div>
  </div>
</template>
