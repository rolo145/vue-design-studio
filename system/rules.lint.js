// Design system rules that lint enforces. A design that passes them is built only from
// system components and theme tokens, so the real app can rebuild it 1:1.
// The prose version is system/guides/RULES.md; keep both in step.
//
// designRules() holds the rules for an app built on Nuxt UI and Tailwind. A rule only this app needs goes
// after it, as an entry of an ESLint flat config.

import { designRules } from "@roland.botka/oxlint-vue-rules/design";

export default [
  ...designRules({ components: new URL("./components/", import.meta.url) }),
];
