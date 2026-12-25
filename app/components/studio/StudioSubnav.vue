<script setup lang="ts">
import { parentPath } from "../../../shared/designTree";
import { systemNavSections, type SystemMenu } from "../../../shared/systemMenu";

const POLL_INTERVAL_MS = 2000;

const route = useRoute();
const open = useSubnavOpen();
const collapsedGroups = useLocalStorage<Record<string, boolean>>("studio-subnav-collapsed-groups", {});

const { tree } = useDesignTree();
const { data: systemMenu, refresh: refreshSystem } = useFetch<SystemMenu>("/api/system", {
  default: () => ({ foundations: [], guides: [], components: [] }),
});

useIntervalFn(() => {
  void refreshSystem();
}, POLL_INTERVAL_MS);

const isSystem = computed(() => route.path.startsWith("/system"));
// Path of the current canvas or folder, marked in the list.
const currentPath = computed(() => route.path.startsWith("/designs/") ? [route.params.path].flat().join("/") : "");
// The level of designs the list shows: what is open, until the designer goes up or into a folder in the list.
const browse = ref(currentPath.value);
watch(currentPath, (path) => {
  browse.value = path;
});
const title = computed(() => isSystem.value ? "Design system" : browse.value.split("/").at(-1) || "Designs");

// The open component, from /system/<Name>; foundation and guide pages have two segments.
const currentComponent = computed(() => {
  const segments = isSystem.value ? [route.params.path].flat().filter(Boolean) : [];
  return segments.length === 1 ? String(segments[0]) : "";
});

// Overview on its own, then Foundations and Rules, then Components.
const sections = computed(() => [
  ...systemNavSections(systemMenu.value).map((section) => ({ ...section, components: false })),
  { label: "Components", items: [], components: true },
]);

function toggleGroup(label: string) {
  collapsedGroups.value = { ...collapsedGroups.value, [label]: !collapsedGroups.value[label] };
}

// A foundation or rules page with subpages shows them until the designer folds it; opening one of its subpages
// unfolds it again. The key names the section, so a foundation and a guide of the same name fold apart.
const pageKey = (section: string, slug: string) => `page:${section}:${slug}`;
watch(() => route.path, (path) => {
  const [, kind, slug] = /^\/system\/(foundations|guides)\/([^/.]+)\./.exec(path) ?? [];
  const key = kind && slug ? pageKey(kind === "foundations" ? "Foundations" : "Rules", slug) : "";
  if (key && collapsedGroups.value[key]) {
    collapsedGroups.value = { ...collapsedGroups.value, [key]: false };
  }
}, { immediate: true });

</script>

<template>
  <nav
    v-if="open && hasSubnav(route.path)"
    :aria-label="title"
    class="flex w-60 shrink-0 flex-col border-r border-default bg-default"
  >
    <div
      class="flex shrink-0 items-center gap-1 pt-2 pr-2 pb-1"
      :class="!isSystem && browse ? 'pl-2' : 'pl-4'"
    >
      <template v-if="!isSystem">
        <UTooltip
          v-if="browse"
          text="Up one level"
        >
          <UButton
            aria-label="Up one level"
            color="neutral"
            icon="i-lucide-arrow-left"
            size="xs"
            square
            variant="ghost"
            @click="browse = parentPath(browse)"
          />
        </UTooltip>
        <p
          class="min-w-0 flex-1 truncate text-sm font-semibold text-highlighted"
          :title="browse || 'Designs'"
        >
          {{ title }}
        </p>
      </template>
      <p
        v-else
        class="min-w-0 flex-1 truncate text-xs font-semibold text-muted"
      >
        {{ title }}
      </p>
      <UButton
        aria-label="Collapse menu"
        color="neutral"
        icon="i-lucide-panel-left-close"
        size="xs"
        square
        variant="ghost"
        @click="open = false"
      />
    </div>

    <div class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pt-1 pb-2">
      <template v-if="!isSystem">
        <StudioDesignList
          :browse="browse"
          :current="currentPath"
          :tree="tree"
          @browse="(path) => (browse = path)"
        />
      </template>

      <template v-if="isSystem">
        <ULink
          activeClass="bg-elevated text-highlighted"
          class="shrink-0 truncate rounded-md px-2 py-1.5 text-sm"
          exact
          to="/system"
        >
          Overview
        </ULink>

        <div
          v-for="section in sections"
          :key="section.label"
          class="flex flex-col gap-1"
        >
          <button
            :aria-expanded="!collapsedGroups[section.label]"
            class="mt-1 flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted hover:text-highlighted"
            type="button"
            @click="toggleGroup(section.label)"
          >
            <UIcon
              class="size-3.5 transition-transform"
              :class="{ '-rotate-90': collapsedGroups[section.label] }"
              name="i-lucide-chevron-down"
            />
            {{ section.label }}
          </button>

          <template v-if="!collapsedGroups[section.label]">
            <SystemComponentMenu
              v-if="section.components"
              :components="systemMenu.components"
              :order="systemMenu.componentOrder"
              :current="currentComponent"
            />
            <template v-else>
              <template
                v-for="item in section.items"
                :key="item.to"
              >
                <div
                  v-if="item.expandable"
                  class="relative flex items-center"
                >
                  <button
                    :aria-expanded="!collapsedGroups[pageKey(section.label, item.expandable)]"
                    :aria-label="`${collapsedGroups[pageKey(section.label, item.expandable)] ? 'Expand' : 'Collapse'} ${item.label}`"
                    class="absolute left-2 z-10 flex size-5 items-center justify-center rounded text-muted hover:text-highlighted"
                    type="button"
                    @click="toggleGroup(pageKey(section.label, item.expandable))"
                  >
                    <UIcon
                      class="size-3.5 transition-transform"
                      :class="{ '-rotate-90': collapsedGroups[pageKey(section.label, item.expandable)] }"
                      name="i-lucide-chevron-down"
                    />
                  </button>
                  <ULink
                    activeClass="bg-elevated text-highlighted"
                    class="flex-1 truncate rounded-md py-1.5 pr-2 pl-7 text-sm"
                    exact
                    :to="item.to"
                  >
                    {{ item.label }}
                  </ULink>
                </div>
                <ULink
                  v-else-if="!item.parent || !collapsedGroups[pageKey(section.label, item.parent)]"
                  activeClass="bg-elevated text-highlighted"
                  class="truncate rounded-md py-1.5 pr-2 text-sm"
                  :class="item.child ? 'pl-11' : 'pl-7'"
                  exact
                  :to="item.to"
                >
                  {{ item.label }}
                </ULink>
              </template>
            </template>
          </template>
        </div>
      </template>
    </div>
  </nav>
</template>
