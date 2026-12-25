<script setup lang="ts">
// Drawn from system/theme/tokens.json: change colors there, not here.
const GROUPS = [
  { label: "Text", prefix: "ui.text" },
  { label: "Background", prefix: "ui.bg" },
  { label: "Borders", prefix: "ui.border" },
];
</script>

<template>
  <div class="space-y-12">
    <section class="space-y-4">
      <h2 class="text-xl font-semibold text-highlighted">
        Theme colors
      </h2>
      <TokenList
        prefix="ui"
        :types="['color']"
        :exclude="GROUPS.map((group) => group.prefix)"
      />
    </section>

    <section
      v-for="group in GROUPS"
      :key="group.label"
      class="space-y-4"
    >
      <h2 class="text-xl font-semibold text-highlighted">
        {{ group.label }}
      </h2>
      <TokenList
        :prefix="group.prefix"
        :types="['color']"
      />
    </section>

    <section class="space-y-4">
      <h2 class="text-xl font-semibold text-highlighted">
        Palette
      </h2>
      <TokenList
        prefix="base"
        :types="['color']"
      />
    </section>
  </div>
</template>
