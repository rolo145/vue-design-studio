import { lintConfig, vueRules } from "@roland.botka/oxlint-vue-rules";
import designSystemRules from "./system/rules.lint.js";

// npm run lint: oxlint checks scripts, and `vue` holds the rules for templates.
export const vue = vueRules(designSystemRules);

export default lintConfig();
