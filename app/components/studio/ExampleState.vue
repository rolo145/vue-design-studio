<script setup lang="ts">
defineProps<{ label: string }>();
</script>

<!-- Drawn inside the system's own frame, where the studio's Tailwind is absent: plain scoped CSS, in px because
     the app may set its own root font size (10px, for example). -->
<template>
  <section class="example-state">
    <h3 class="example-state-label">
      {{ label }}
    </h3>
    <div class="example-state-box">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.example-state {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.example-state-label {
  margin: 0;
  font: 500 14px/20px system-ui, sans-serif;
  color: #737373;
}

.example-state-box {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 16px;
  padding: 24px;
  border: 1px solid #e5e5e5;
  border-radius: 8px;
}
</style>
