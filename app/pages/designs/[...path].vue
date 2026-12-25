<script setup lang="ts">
import { findNode } from "../../../shared/designTree";

const route = useRoute();
const path = computed(() => [route.params.path].flat().join("/"));

const { tree, loaded: treeLoaded } = useDesignTree();
const node = computed(() => findNode(tree.value, path.value));

const note = computed(() => {
  const value = [route.query.note].flat()[0];
  return typeof value === "string" && value !== "" ? value : null;
});
</script>

<template>
  <div v-if="!treeLoaded" />
  <p
    v-else-if="!node"
    class="p-8 text-muted"
  >
    This folder does not exist.
  </p>
  <StudioDocView
    v-else-if="note"
    :name="note"
    :path="path"
  />
  <div
    v-else
    class="flex size-full"
  >
    <div
      v-if="node.isCanvas"
      class="size-full min-w-0 flex-1"
    >
      <StudioCanvasPage
        :node="node"
        :path="path"
      />
    </div>
    <div
      v-else
      class="h-full min-w-0 flex-1 overflow-y-auto"
    >
      <div class="mx-auto max-w-5xl space-y-6 p-10">
        <h1 class="text-3xl font-semibold text-highlighted">
          Designs
        </h1>
        <StudioDesignTable
          v-if="node.children.length > 0"
          :tree="tree"
          :unfold="path.split('/')[0]"
        />
        <p
          v-else-if="node.notes.length === 0"
          class="rounded-lg border border-default p-4 text-muted"
        >
          This folder is empty.
        </p>
        <p
          v-else
          class="rounded-lg border border-default p-4 text-muted"
        >
          This folder has only notes. Open one from the tree.
        </p>
      </div>
    </div>
  </div>
</template>
