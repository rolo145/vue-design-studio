<script setup lang="ts">
import "~/assets/css/main.css";
import "~/assets/css/studio.css";

const route = useRoute();
const open = useSubnavOpen();
</script>

<template>
  <div class="flex h-dvh">
    <StudioRail />
    <StudioSubnav />
    <main class="relative min-h-0 min-w-0 flex-1">
      <UTooltip
        v-if="!open && hasSubnav(route.path)"
        text="Expand menu"
      >
        <UButton
          aria-label="Expand menu"
          class="absolute top-3 left-3 z-10"
          color="neutral"
          icon="i-lucide-panel-left-open"
          size="sm"
          square
          variant="outline"
          @click="open = true"
        />
      </UTooltip>
      <slot />
    </main>
    <StudioSearch />
  </div>
</template>
