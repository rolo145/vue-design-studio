<script setup lang="ts">
import type { Comment, CommentDraft } from "../../../shared/comments";

const props = defineProps<{
  frames: Frame[];
  camera: Camera;
  locate: (screen: string, x: number, y: number) => { x: number; y: number } | null;
  comments: Comment[];
  numbers: Map<string, number>;
  showResolved: boolean;
  draft: Omit<CommentDraft, "text"> | null;
}>();

const emit = defineEmits<{
  save: [text: string];
  cancel: [];
  resolve: [id: string];
  reopen: [id: string];
  remove: [id: string];
}>();

const selected = defineModel<string | null>("selected", { required: true });

const framesByScreen = computed(() => new Map(props.frames.map((frame) => [frame.screen, frame])));

// Board coordinates to screen coordinates of the board container.
function place(screen: string, x: number, y: number) {
  const frame = framesByScreen.value.get(screen);
  // x and y are page coordinates of the screen; where they are in the frame depends on its scroll.
  const point = frame ? props.locate(screen, x, y) : null;
  if (!frame || !point) {
    return null;
  }
  return {
    left: props.camera.x + (frame.x + point.x) * props.camera.zoom,
    top: props.camera.y + (frame.y + point.y) * props.camera.zoom,
  };
}

const pins = computed(() => props.comments
  .filter((comment) => props.showResolved || comment.status === "open" || comment.id === selected.value)
  .flatMap((comment) => {
    const position = place(comment.screen, comment.x, comment.y);
    return position ? [{ comment, number: props.numbers.get(comment.id) ?? 0, ...position }] : [];
  }));

const selectedPin = computed(() => pins.value.find((pin) => pin.comment.id === selected.value) ?? null);
const draftPosition = computed(() => props.draft ? place(props.draft.screen, props.draft.x, props.draft.y) : null);

const text = ref("");
const textarea = useTemplateRef<{ textareaRef?: HTMLTextAreaElement }>("textarea");

watch(() => props.draft, async (draft) => {
  text.value = "";
  if (draft) {
    await nextTick();
    textarea.value?.textareaRef?.focus();
  }
});

function save() {
  if (text.value.trim() !== "") {
    emit("save", text.value.trim());
  }
}

function onDraftKey(event: KeyboardEvent) {
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    save();
  } else if (event.key === "Escape") {
    event.stopPropagation();
    emit("cancel");
  }
}

const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
</script>

<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden">
    <button
      v-for="pin in pins"
      :key="pin.comment.id"
      :aria-label="`Comment ${pin.number}`"
      class="pointer-events-auto absolute flex size-7 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-default text-xs font-semibold tabular-nums"
      :class="[
        pin.comment.status === 'open' ? 'bg-inverted text-inverted' : 'bg-elevated text-muted',
        selected === pin.comment.id ? 'ring-2 ring-inverted ring-offset-2' : '',
      ]"
      :style="{ left: `${pin.left}px`, top: `${pin.top}px` }"
      data-comment-pin
      type="button"
      @click="selected = selected === pin.comment.id ? null : pin.comment.id"
      @pointerdown.stop
    >
      {{ pin.number }}
    </button>

    <div
      v-if="draft && draftPosition"
      class="pointer-events-auto absolute"
      :style="{ left: `${draftPosition.left}px`, top: `${draftPosition.top}px` }"
      @pointerdown.stop
      @wheel.stop
    >
      <span class="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-inverted" />
      <div class="absolute top-3 left-3 w-72 rounded-md border border-default bg-default p-3">
        <UTextarea
          ref="textarea"
          v-model="text"
          :maxlength="2000"
          :rows="3"
          autoresize
          class="w-full"
          placeholder="What should change here?"
          @keydown="onDraftKey"
        />
        <div class="mt-2 flex items-center justify-end gap-2">
          <UButton
            color="neutral"
            size="sm"
            variant="ghost"
            @click="emit('cancel')"
          >
            Cancel
          </UButton>
          <UButton
            :disabled="text.trim() === ''"
            color="neutral"
            size="sm"
            @click="save"
          >
            Comment
          </UButton>
        </div>
      </div>
    </div>

    <div
      v-if="selectedPin"
      class="pointer-events-auto absolute w-80 rounded-md border border-default bg-default p-3 text-sm"
      :style="{ left: `${selectedPin.left + 20}px`, top: `${selectedPin.top + 20}px` }"
      data-comment-card
      @pointerdown.stop
      @wheel.stop
    >
      <div class="flex items-center justify-between gap-2 text-xs text-muted">
        <span>#{{ selectedPin.number }} · {{ selectedPin.comment.screen }}</span>
        <span>{{ dateFormat.format(new Date(selectedPin.comment.createdAt)) }}</span>
      </div>
      <p class="mt-2 whitespace-pre-wrap text-highlighted">
        {{ selectedPin.comment.text }}
      </p>
      <div
        v-if="selectedPin.comment.reply"
        class="mt-3 border-l-2 border-default pl-3"
      >
        <p class="text-xs text-muted">
          Agent
        </p>
        <p class="whitespace-pre-wrap text-toned">
          {{ selectedPin.comment.reply }}
        </p>
      </div>
      <div class="mt-3 flex items-center justify-between gap-2">
        <UButton
          color="error"
          size="sm"
          variant="ghost"
          @click="emit('remove', selectedPin.comment.id)"
        >
          Delete
        </UButton>
        <UButton
          v-if="selectedPin.comment.status === 'open'"
          color="neutral"
          icon="i-lucide-check"
          size="sm"
          variant="outline"
          @click="emit('resolve', selectedPin.comment.id)"
        >
          Resolve
        </UButton>
        <UButton
          v-else
          color="neutral"
          size="sm"
          variant="outline"
          @click="emit('reopen', selectedPin.comment.id)"
        >
          Reopen
        </UButton>
      </div>
    </div>
  </div>
</template>
