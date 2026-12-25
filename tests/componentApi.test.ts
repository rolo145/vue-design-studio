import { describe, expect, it } from "vitest";
import { readComponentApi } from "../server/utils/componentApi";

const SOURCE = `<script setup lang="ts" generic="T extends Record<string, unknown>">
const { size = "md" } = defineProps<{
  /** The text on the button. */
  label: string;
  size?: "sm" | "md";
}>();
const open = defineModel<boolean>("open", { default: false });
const emit = defineEmits<{
  /** Fired on click. */
  (event: "click", value: MouseEvent): void;
}>();
</script>

<template>
  <button><slot /><slot name="icon" /></button>
  <template v-if="open"><slot name="icon" /></template>
</template>
`;

describe("readComponentApi", () => {
  it("reads props, defaults, v-model, events and slots from the file", () => {
    expect(readComponentApi(SOURCE)).toEqual({
      props: [
        { name: "label", type: "string", required: true, default: "", description: "The text on the button." },
        { name: "size", type: "\"sm\" | \"md\"", required: false, default: "\"md\"", description: "" },
        { name: "open", type: "boolean (v-model:open)", required: false, default: "false", description: "" },
      ],
      events: [{ name: "click", arguments: "value: MouseEvent", description: "Fired on click." }],
      slots: ["default", "icon"],
    });
  });

  it("reads runtime props and array emits", () => {
    const api = readComponentApi(`<script setup>
defineProps({ title: { type: String, required: true, default: "Hi" }, count: Number });
defineEmits(["close"]);
</script>`);
    expect(api.props).toEqual([
      { name: "title", type: "String", required: true, default: "\"Hi\"", description: "" },
      { name: "count", type: "Number", required: false, default: "", description: "" },
    ]);
    expect(api.events).toEqual([{ name: "close", arguments: "", description: "" }]);
  });
});
