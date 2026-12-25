<script setup lang="ts">
import { findNode, roundName, type DesignNode, type DesignRound } from "../../../shared/designTree";

// One level of designs at a time, like a folder: at the top and in a folder, its Markdown files, its folders (to go
// into, here in the list) and its canvases (to open, and to show what is in it even when it is already open); in a canvas, its Markdown files and its designs (rounds), each
// jumping to its first frame on the board. `browse` is the level shown, "" for the top.
const props = defineProps<{ tree: DesignNode[]; current: string; browse: string }>();
const emit = defineEmits<{ browse: [path: string] }>();

const route = useRoute();
const { requestFocus } = useBoardFocus();

const node = computed(() => (props.browse ? findNode(props.tree, props.browse) : null));
const notes = computed(() => node.value?.notes ?? []);
const children = computed(() => (props.browse ? node.value?.children ?? [] : props.tree));
const folders = computed(() => children.value.filter((child) => !child.isCanvas));
const canvases = computed(() => children.value.filter((child) => child.isCanvas));

const queryValue = (key: string) => {
  const value = [route.query[key]].flat()[0];
  return typeof value === "string" && value !== "" ? value : null;
};
const note = computed(() => queryValue("note"));
const frame = computed(() => queryValue("frame"));

const href = (path: string) => `/designs/${encodePath(path)}`;
const rowClass = "flex min-w-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-sm hover:bg-elevated";
const activeClass = "bg-elevated text-highlighted";
const headingClass = "px-2 pt-3 pb-1 text-xs font-medium text-muted";
// The open canvas, or the folder that holds it, is marked.
const holdsCurrent = (path: string) => props.current === path || props.current.startsWith(`${path}/`);
const isOpenCanvas = (path: string) => props.current === path && !note.value;
const isNote = (name: string) => props.current === props.browse && note.value === name;
const isRound = (round: DesignRound) => !note.value && props.current === props.browse && frame.value !== null && round.screens.includes(frame.value);
</script>

<template>
  <div class="flex flex-col">
    <template v-if="notes.length > 0">
      <p :class="headingClass">
        Files
      </p>
      <NuxtLink
        v-for="name in notes"
        :key="`note-${name}`"
        :class="[rowClass, isNote(name) ? activeClass : '']"
        :to="{ path: href(browse), query: { note: name } }"
      >
        <UIcon
          class="size-4 shrink-0 text-dimmed"
          name="i-lucide-file-text"
        />
        <span
          class="truncate"
          :title="name"
        >{{ name }}</span>
      </NuxtLink>
    </template>

    <template v-if="node?.isCanvas">
      <p :class="headingClass">
        Designs
      </p>
      <template
        v-for="round in node.rounds"
        :key="`round-${round.name ?? ''}`"
      >
        <NuxtLink
          v-if="round.screens[0]"
          :class="[rowClass, isRound(round) ? activeClass : '']"
          :to="{ path: href(node.path), query: { frame: round.screens[0] } }"
          @click="requestFocus(round.screens[0])"
        >
          <span
            v-if="roundName(round).number !== null"
            class="w-5 shrink-0 text-xs text-dimmed tabular-nums"
          >{{ roundName(round).number }}</span>
          <span
            class="truncate"
            :title="round.description || roundName(round).title"
          >{{ roundName(round).title }}</span>
          <span class="ml-auto shrink-0 text-xs text-dimmed tabular-nums">{{ round.screens.length }}</span>
        </NuxtLink>
      </template>
    </template>

    <template v-if="folders.length > 0 || canvases.length > 0">
      <p
        v-if="notes.length > 0 || node?.isCanvas"
        :class="headingClass"
      >
        {{ node?.isCanvas ? "Inside" : "Canvases" }}
      </p>
      <button
        v-for="folder in folders"
        :key="folder.path"
        :class="[rowClass, holdsCurrent(folder.path) ? 'text-highlighted' : '']"
        type="button"
        @click="emit('browse', folder.path)"
      >
        <UIcon
          class="size-4 shrink-0 text-dimmed"
          name="i-lucide-folder"
        />
        <span
          class="truncate"
          :class="{ 'font-semibold': holdsCurrent(folder.path) }"
          :title="folder.name"
        >{{ folder.name }}</span>
        <UIcon
          class="ml-auto size-4 shrink-0 text-dimmed"
          name="i-lucide-chevron-right"
        />
      </button>
      <NuxtLink
        v-for="canvas in canvases"
        :key="canvas.path"
        :class="[rowClass, isOpenCanvas(canvas.path) ? activeClass : '']"
        :to="href(canvas.path)"
        @click="emit('browse', canvas.path)"
      >
        <UIcon
          class="size-4 shrink-0 text-dimmed"
          name="i-lucide-layout-template"
        />
        <span
          class="truncate"
          :title="canvas.name"
        >{{ canvas.name }}</span>
        <span class="ml-auto shrink-0 text-xs text-dimmed">{{ canvas.updatedAt > 0 ? timeAgo(canvas.updatedAt) : "" }}</span>
      </NuxtLink>
    </template>

    <p
      v-if="notes.length === 0 && children.length === 0 && !node?.isCanvas"
      class="px-2 py-1.5 text-sm text-muted"
    >
      {{ browse ? "This folder is empty." : "No designs yet." }}
    </p>
  </div>
</template>
