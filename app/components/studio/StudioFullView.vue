<script setup lang="ts">
import { roundLabel, screenPosition, type DesignRound } from "../../../shared/designTree";

const props = defineProps<{ canvas: string; rounds: DesignRound[]; screen: string }>();

const emit = defineEmits<{
  close: [];
  go: [screen: string];
}>();

const position = computed(() => screenPosition(props.rounds, props.screen));
const src = computed(() => `/preview/${encodePath(props.canvas)}/${encodePath(props.screen)}`);
const name = computed(() => props.screen.split("/").at(-1) ?? props.screen);
const round = computed(() => position.value.round && position.value.round.name !== null ? roundLabel(position.value.round) : "");

// Present is a button here; the rarer actions sit in the ⋯ menu, as on the board.
const { copyLinkItem, exportItem } = useScreenActions(() => props.canvas, () => props.screen);
const moreItems = computed(() => [[copyLinkItem, exportItem.value]]);

const iframe = useTemplateRef<HTMLIFrameElement>("iframe");
const screenStates = useScreenStates(iframe);

// The screen gets the keyboard, as on the board when a frame is active.
watch(src, async () => {
  await nextTick();
  iframe.value?.contentWindow?.focus();
}, { immediate: true });

function step(target: string | null) {
  if (target) emit("go", target);
}

// Keys pressed in the studio window. Inside the screen only Esc reaches the studio (as studio:escape).
useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
  // A dialog over the studio (the Ctrl+K search) takes its own keys.
  if (document.querySelector("[role='dialog'][data-state='open']")) return;
  if (event.key === "Escape") {
    emit("close");
  } else if (event.key === "ArrowLeft") {
    step(position.value.prev);
  } else if (event.key === "ArrowRight") {
    step(position.value.next);
  }
});

useEventListener(window, "message", (event: MessageEvent) => {
  if (event.origin === location.origin && event.data?.type === "studio:escape") {
    emit("close");
  }
});
</script>

<template>
  <div
    aria-label="Screen"
    class="absolute inset-0 z-20 flex flex-col bg-default"
    role="region"
  >
    <header class="flex h-12 shrink-0 items-center gap-3 border-b border-default px-3">
      <UTooltip
        :kbds="['Esc']"
        text="Back to board"
      >
        <UButton
          color="neutral"
          icon="i-lucide-arrow-left"
          label="Board"
          size="sm"
          variant="ghost"
          @click="emit('close')"
        />
      </UTooltip>

      <div class="flex min-w-0 flex-1 items-baseline gap-2">
        <h2 class="truncate text-sm font-semibold text-highlighted">
          {{ name }}
        </h2>
        <span
          v-if="round"
          class="truncate text-sm text-muted"
        >{{ round }}</span>
        <div
          v-if="screenStates.states.value.length > 1"
          aria-label="States"
          class="ml-3 flex min-w-0 items-center gap-0.5 self-center overflow-x-auto"
          role="group"
        >
          <button
            v-for="state in screenStates.states.value"
            :key="state"
            :aria-pressed="state === screenStates.current.value"
            class="shrink-0 cursor-pointer rounded-md px-2 py-0.5 text-sm whitespace-nowrap"
            :class="state === screenStates.current.value ? 'bg-accented text-highlighted' : 'text-muted hover:text-highlighted'"
            type="button"
            @click="screenStates.show(state)"
          >
            {{ state }}
          </button>
        </div>
      </div>

      <div
        v-if="position.total > 1"
        class="flex shrink-0 items-center gap-1"
      >
        <UTooltip
          :kbds="['ArrowLeft']"
          text="Previous screen"
        >
          <UButton
            aria-label="Previous screen"
            color="neutral"
            :disabled="!position.prev"
            icon="i-lucide-chevron-left"
            size="sm"
            square
            variant="ghost"
            @click="step(position.prev)"
          />
        </UTooltip>
        <span class="min-w-12 text-center text-xs text-muted tabular-nums">
          {{ position.index + 1 }} / {{ position.total }}
        </span>
        <UTooltip
          :kbds="['ArrowRight']"
          text="Next screen"
        >
          <UButton
            aria-label="Next screen"
            color="neutral"
            :disabled="!position.next"
            icon="i-lucide-chevron-right"
            size="sm"
            square
            variant="ghost"
            @click="step(position.next)"
          />
        </UTooltip>
      </div>

      <UButton
        color="neutral"
        icon="i-lucide-presentation"
        label="Present"
        size="sm"
        variant="ghost"
        @click="openPresenter(canvas, screen)"
      />
      <UDropdownMenu
        :content="{ align: 'end' }"
        :items="moreItems"
      >
        <UButton
          aria-label="More"
          color="neutral"
          icon="i-lucide-ellipsis"
          size="sm"
          square
          variant="ghost"
        />
      </UDropdownMenu>
    </header>

    <iframe
      :key="src"
      ref="iframe"
      class="min-h-0 flex-1 border-0"
      :src="src"
      :title="screen"
    />
  </div>
</template>
