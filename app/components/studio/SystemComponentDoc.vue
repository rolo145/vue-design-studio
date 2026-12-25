<script setup lang="ts">
import type { ComponentApi } from "../../../shared/componentApi";
import { parseComponentDoc, type ComponentDoc } from "../../../shared/systemDocs";
import type { SystemMenu } from "../../../shared/systemMenu";

// A component's page, the same for every component: name, description and tags; its examples; how to use it
// (its doc); the props, events and slots its file declares; related components; its source.
const props = defineProps<{ name: string }>();

const doc = shallowRef<ComponentDoc | null>(null);
const missing = ref(false);

const hasExamples = computed(() => Boolean(findExamplesLoader(props.name)));

const examplesCode = ref("");
const componentPath = computed(() => findComponentPath(props.name));

const { data: api } = useFetch<ComponentApi>(() => `/api/component-api/${encodeURIComponent(props.name)}`);
const { data: systemMenu } = useFetch<SystemMenu>("/api/system");

// Components the doc names (`Button`), as links.
const related = computed(() => {
  const known = new Set(systemMenu.value?.components.map((entry) => entry.name) ?? []);
  const named = [...(doc.value?.body ?? "").matchAll(/`([A-Z][A-Za-z0-9]+)`/g)].map((match) => match[1] as string);
  return [...new Set(named)].filter((name) => name !== props.name && known.has(name));
});

onMounted(async () => {
  examplesCode.value = await findExamplesSourceLoader(props.name)?.() ?? "";
  const loader = findDocLoader(props.name);
  if (loader) {
    doc.value = parseComponentDoc(await loader(), props.name);
  } else {
    missing.value = !hasExamples.value;
  }
});
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-12 p-10">
    <header class="space-y-3">
      <h1 class="text-3xl font-semibold text-highlighted">
        {{ doc?.title ?? name }}
      </h1>
      <p
        v-if="doc?.description"
        class="text-lg text-muted"
      >
        {{ doc.description }}
      </p>
      <div
        v-if="api?.tags.length"
        class="flex gap-2"
      >
        <UBadge
          v-for="tag in api.tags"
          :key="tag"
          color="neutral"
          :label="tag"
          variant="subtle"
        />
      </div>
    </header>

    <p
      v-if="missing"
      class="text-muted"
    >
      This component has no docs or examples yet. Ask the agent to add them.
    </p>

    <section
      v-if="hasExamples"
      class="space-y-3"
    >
      <h2 class="text-xl font-semibold text-highlighted">
        Examples
      </h2>
      <SystemFrame
        :src="`/system-preview/examples/${encodeURIComponent(name)}`"
        :title="`${name} examples`"
      />
      <details
        v-if="examplesCode"
        class="group"
      >
        <summary class="flex list-none items-center gap-1 text-sm font-medium text-muted hover:text-highlighted [&::-webkit-details-marker]:hidden">
          <UIcon
            class="size-4 transition-transform group-open:rotate-90"
            name="i-lucide-chevron-right"
          />
          Show code
        </summary>
        <pre class="mt-3 overflow-x-auto rounded-lg border border-default bg-muted p-4 font-mono text-sm"><code>{{ examplesCode }}</code></pre>
      </details>
    </section>

    <section
      v-if="doc?.body"
      class="space-y-3"
    >
      <h2 class="text-xl font-semibold text-highlighted">
        Usage
      </h2>
      <StudioMarkdown
        :headingOffset="1"
        :text="doc.body"
      />
    </section>

    <section
      v-if="api && (api.props.length || api.events.length || api.slots.length)"
      class="space-y-6"
    >
      <h2 class="text-xl font-semibold text-highlighted">
        API
      </h2>
      <p class="text-sm text-muted">
        Read from the component's file.
      </p>

      <div
        v-if="api.props.length"
        class="space-y-2"
      >
        <h3 class="font-semibold text-highlighted">
          Props
        </h3>
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-default text-left text-muted">
              <th class="py-2 pr-4 font-normal">
                Name
              </th>
              <th class="py-2 pr-4 font-normal">
                Type
              </th>
              <th class="py-2 pr-4 font-normal">
                Default
              </th>
              <th class="py-2 font-normal">
                Description
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="prop in api.props"
              :key="prop.name"
              class="border-b border-muted align-top"
            >
              <td class="py-2 pr-4 font-mono whitespace-nowrap text-highlighted">
                {{ prop.name }}<span
                  v-if="prop.required"
                  class="text-error"
                >*</span>
              </td>
              <td class="py-2 pr-4 font-mono text-xs text-toned">
                {{ prop.type }}
              </td>
              <td class="py-2 pr-4 font-mono text-xs text-toned">
                {{ prop.default || "—" }}
              </td>
              <td class="py-2 text-muted">
                {{ prop.description }}
              </td>
            </tr>
          </tbody>
        </table>
        <p class="text-xs text-dimmed">
          * required
        </p>
      </div>

      <div
        v-if="api.events.length"
        class="space-y-2"
      >
        <h3 class="font-semibold text-highlighted">
          Events
        </h3>
        <table class="w-full border-collapse text-sm">
          <tbody>
            <tr
              v-for="item in api.events"
              :key="item.name"
              class="border-b border-muted align-top"
            >
              <td class="py-2 pr-4 font-mono whitespace-nowrap text-highlighted">
                {{ item.name }}
              </td>
              <td class="py-2 pr-4 font-mono text-xs text-toned">
                {{ item.arguments }}
              </td>
              <td class="py-2 text-muted">
                {{ item.description }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-if="api.slots.length"
        class="space-y-2"
      >
        <h3 class="font-semibold text-highlighted">
          Slots
        </h3>
        <p class="font-mono text-sm text-highlighted">
          {{ api.slots.join(", ") }}
        </p>
      </div>
    </section>

    <section
      v-if="related.length"
      class="space-y-3"
    >
      <h2 class="text-xl font-semibold text-highlighted">
        Related
      </h2>
      <div class="flex flex-wrap gap-2">
        <ULink
          v-for="item in related"
          :key="item"
          class="rounded-md border border-default px-2 py-1 font-mono text-sm hover:bg-elevated"
          :to="`/system/${encodeURIComponent(item)}`"
        >
          {{ item }}
        </ULink>
      </div>
    </section>

    <section
      v-if="componentPath"
      class="space-y-3"
    >
      <h2 class="text-xl font-semibold text-highlighted">
        Source
      </h2>
      <p class="rounded-lg border border-default p-4 font-mono text-sm">
        {{ componentPath }}
      </p>
    </section>
  </main>
</template>
