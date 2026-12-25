<script setup lang="ts">
import { marked } from "marked";

// headingOffset moves every heading down that many levels, for markdown placed under a heading of the page.
const props = defineProps<{ text: string; headingOffset?: number }>();

const html = computed(() => {
  const offset = props.headingOffset ?? 0;
  const text = offset ? props.text.replace(/^(#{1,6})(?= )/gm, (hashes) => "#".repeat(Math.min(6, hashes.length + offset))) : props.text;
  return marked.parse(text, { async: false });
});
</script>

<template>
  <!-- eslint-disable vue/no-v-html -- content comes from local markdown files in this repo -->
  <article
    class="space-y-4 [&_h1]:text-2xl [&_h1]:font-semibold [&_h1]:text-highlighted [&_code]:rounded [&_code]:bg-elevated [&_code]:px-1 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-highlighted [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-highlighted [&_h4]:font-semibold [&_li]:ml-5 [&_li]:mt-1 [&_ol]:list-decimal [&_ul]:list-disc [&_a]:text-primary [&_a]:underline [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm [&_th]:border [&_th]:border-default [&_th]:bg-muted [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_td]:border [&_td]:border-default [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-muted [&_pre]:p-4 [&_pre_code]:bg-transparent [&_pre_code]:p-0"
    v-html="html"
  />
</template>
