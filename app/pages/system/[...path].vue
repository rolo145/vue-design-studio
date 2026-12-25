<script setup lang="ts">
// The design system's pages: studio text, with the system's own content in a SystemFrame.
const route = useRoute();
// /system, /system/foundations/<slug>, /system/guides/<slug> or /system/<Component>.
const segments = computed(() => [route.params.path].flat().filter(Boolean).map(String));
const kind = computed(() => {
  const [first, second] = segments.value;
  if (!first) return "overview";
  if (second && first === "foundations") return "foundation";
  if (second && first === "guides") return "guide";
  return "component";
});
const key = computed(() => segments.value.join("/"));
</script>

<template>
  <div class="size-full overflow-y-auto">
    <SystemOverviewPage v-if="kind === 'overview'" />
    <SystemFoundation
      v-else-if="kind === 'foundation'"
      :key="key"
      :slug="segments[1]!"
    />
    <SystemGuide
      v-else-if="kind === 'guide'"
      :key="key"
      :slug="segments[1]!"
    />
    <SystemComponentDoc
      v-else
      :key="key"
      :name="segments[0]!"
    />
  </div>
</template>
