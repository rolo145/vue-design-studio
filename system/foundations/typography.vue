<script setup lang="ts">
const TYPE_SCALE = [
  { label: "4xl", className: "text-4xl font-semibold" },
  { label: "3xl", className: "text-3xl font-semibold" },
  { label: "2xl", className: "text-2xl font-semibold" },
  { label: "xl", className: "text-xl font-medium" },
  { label: "lg", className: "text-lg" },
  { label: "base", className: "text-base" },
  { label: "sm", className: "text-sm" },
  { label: "xs", className: "text-xs" },
];

// Font tokens from system/theme/tokens.json when there are any; otherwise the font the page ends up with.
const { set } = useSystemTokens();
const hasFontTokens = computed(() => Boolean(set?.tokens.some((token) => token.cssVar && ["fontFamily", "typography"].includes(token.type))));

const font = ref("");

onMounted(() => {
  font.value = getComputedStyle(document.body).fontFamily;
});
</script>

<template>
  <div class="space-y-12">
    <section class="space-y-2">
      <h2 class="text-xl font-semibold text-highlighted">
        Font
      </h2>
      <TokenList
        v-if="hasFontTokens"
        :types="['fontFamily', 'typography']"
        :exclude="['base']"
      />
      <p
        v-else
        class="text-sm text-muted"
      >
        {{ font }}
      </p>
    </section>

    <section class="space-y-4">
      <h2 class="text-xl font-semibold text-highlighted">
        Type scale
      </h2>
      <div
        v-for="step in TYPE_SCALE"
        :key="step.label"
        class="flex items-baseline gap-6"
      >
        <code class="w-16 shrink-0 text-xs text-muted">text-{{ step.label }}</code>
        <p :class="step.className">
          The quick brown fox jumps over the lazy dog
        </p>
      </div>
    </section>
  </div>
</template>
