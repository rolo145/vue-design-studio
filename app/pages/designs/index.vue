<script setup lang="ts">
const { tree, loaded } = useDesignTree();
</script>

<template>
  <div class="h-full overflow-y-auto">
    <div class="mx-auto max-w-5xl space-y-6 p-10">
      <h1 class="text-3xl font-semibold text-highlighted">
        Designs
      </h1>

      <StudioDesignTable
        v-if="tree.length > 0"
        :tree="tree"
      />
      <p
        v-else-if="loaded"
        class="rounded-lg border border-default p-4 text-muted"
      >
        No designs yet. Tell the agent what you want to design.
      </p>
    </div>
  </div>
</template>
