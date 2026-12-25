// What a component declares, read from its file (server/utils/componentApi.ts), for its Design system page.
export type ComponentProp = { name: string; type: string; required: boolean; default: string; description: string };
export type ComponentEvent = { name: string; arguments: string; description: string };
// `tags` come from system/docs/menu.json ("Beta", "Deprecated", …).
export type ComponentApi = { name: string; file: string; tags: string[]; props: ComponentProp[]; events: ComponentEvent[]; slots: string[] };
