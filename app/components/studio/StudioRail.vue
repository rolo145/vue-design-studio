<script setup lang="ts">
const route = useRoute();
const searchOpen = useStudioSearch();

const sections = [
  { label: "Designs", icon: "i-lucide-layers", to: "/designs" },
  { label: "Design system", icon: "i-lucide-swatch-book", to: "/system" },
];
</script>

<template>
  <nav
    aria-label="Main"
    class="flex w-14 shrink-0 flex-col items-center gap-2 border-r border-default bg-default py-3"
  >
    <UTooltip
      :content="{ side: 'right' }"
      text="Home"
    >
      <NuxtLink
        aria-label="Home"
        class="mb-2 block rounded-md"
        to="/"
      >
        <StudioLogo class="size-8 text-highlighted" />
      </NuxtLink>
    </UTooltip>

    <UTooltip
      :content="{ side: 'right' }"
      :kbds="['meta', 'K']"
      text="Search"
    >
      <UButton
        aria-label="Search"
        color="neutral"
        icon="i-lucide-search"
        size="lg"
        square
        variant="ghost"
        @click="searchOpen = true"
      />
    </UTooltip>

    <UTooltip
      v-for="section in sections"
      :key="section.to"
      :content="{ side: 'right' }"
      :text="section.label"
    >
      <UButton
        :aria-label="section.label"
        color="neutral"
        :icon="section.icon"
        size="lg"
        square
        :to="section.to"
        :variant="route.path.startsWith(section.to) ? 'soft' : 'ghost'"
      />
    </UTooltip>
  </nav>
</template>
