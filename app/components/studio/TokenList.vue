<script setup lang="ts">
import type { ResolvedToken } from "../../../shared/tokens";
import { modesChanging, tokenValueCss } from "../../../shared/tokens";

// The design system's tokens under one path, for foundation pages: preview, name, CSS variable, alias,
// value, description, and the value in each mode. Used inside system/foundations/*.vue.
const props = withDefaults(defineProps<{
  prefix?: string;
  types?: string[];
  exclude?: string[];
}>(), { prefix: "", types: () => [], exclude: () => [] });

const { set, error } = useSystemTokens();

const under = (path: string, prefix: string) => !prefix || path === prefix || path.startsWith(`${prefix}.`);

const tokens = computed(() => (set?.tokens ?? []).filter((token) =>
  under(token.path, props.prefix) &&
  (!props.types.length || props.types.includes(token.type)) &&
  !props.exclude.some((prefix) => under(token.path, prefix))));

// Only the modes that change one of these tokens get a column.
const modes = computed(() => set ? modesChanging(set, tokens.value) : []);

function name(token: ResolvedToken): string {
  return token.path.replace(/\.\$root$/, "");
}

// The preview shows the live variable when there is one, so it is what the screens get.
function preview(token: ResolvedToken, value?: string): Record<string, string> | null {
  const css = value ?? (token.cssVar ? `var(${token.cssVar})` : tokenValueCss(token));
  switch (token.type) {
    case "color": return { background: css };
    case "shadow": return { boxShadow: css };
    case "border": return { border: css };
    case "fontFamily": return { fontFamily: css };
    case "dimension": return token.path.includes("radius") ? { borderRadius: css } : null;
    default: return null;
  }
}

function modeValue(token: ResolvedToken, tokensOfMode: ResolvedToken[]): string {
  const match = tokensOfMode.find((candidate) => candidate.path === token.path);
  return match ? tokenValueCss(match) : "";
}
</script>

<!-- Drawn inside the system's own frame, where the studio's Tailwind is absent: plain scoped CSS, in px because
     the app may set its own root font size (10px, for example). -->
<template>
  <p
    v-if="error"
    class="token-error"
  >
    {{ error }}
  </p>
  <table
    v-else-if="tokens.length"
    class="token-list"
  >
    <thead>
      <tr>
        <th />
        <th>Token</th>
        <th>Value</th>
        <th
          v-for="mode in modes"
          :key="mode.name"
        >
          {{ mode.name }}
        </th>
        <th>Description</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="token in tokens"
        :key="token.path"
      >
        <td>
          <div
            v-if="preview(token)"
            :class="['token-preview', `token-preview-${token.type}`]"
            :style="preview(token)!"
          >
            <template v-if="token.type === 'fontFamily'">
              Aa
            </template>
          </div>
        </td>
        <td>
          <div class="token-name">
            {{ name(token) }}
          </div>
          <code
            v-if="token.cssVar"
            class="token-var"
          >{{ token.cssVar }}</code>
        </td>
        <td>
          <code class="token-value">{{ tokenValueCss(token) }}</code>
          <div
            v-if="token.alias"
            class="token-alias"
          >
            {{ token.alias }}
          </div>
        </td>
        <td
          v-for="mode in modes"
          :key="mode.name"
        >
          <div class="token-mode">
            <span
              v-if="token.type === 'color'"
              class="token-mode-swatch"
              :style="{ background: modeValue(token, mode.tokens) }"
            />
            <code class="token-value">{{ modeValue(token, mode.tokens) }}</code>
          </div>
        </td>
        <td class="token-description">
          {{ token.description }}
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.token-list {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font: 400 13px/18px system-ui, sans-serif;
  color: #171717;
}

.token-list th {
  padding: 0 12px 8px 0;
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  color: #737373;
}

.token-list td {
  padding: 8px 12px 8px 0;
  border-top: 1px solid #f0f0f0;
  vertical-align: top;
}

.token-list th:first-child {
  width: 52px;
}

.token-list th:nth-child(2),
.token-list th:nth-child(3) {
  width: 30%;
}

.token-list code,
.token-name,
.token-alias {
  overflow-wrap: anywhere;
}

.token-preview {
  width: 40px;
  height: 40px;
  border: 1px solid #e5e5e5;
  border-radius: 6px;
  box-sizing: border-box;
}

.token-preview-fontFamily {
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  font-size: 20px;
}

.token-preview-dimension {
  background: #f5f5f5;
}

.token-preview-shadow {
  border: none;
  background: #fff;
}

.token-name {
  font-weight: 500;
}

.token-var,
.token-value {
  font: 400 12px/16px ui-monospace, Menlo, monospace;
  color: #404040;
}

.token-alias {
  margin-top: 2px;
  font: 400 12px/16px ui-monospace, Menlo, monospace;
  color: #a3a3a3;
}

.token-mode {
  display: flex;
  align-items: center;
  gap: 6px;
}

.token-mode-swatch {
  width: 16px;
  height: 16px;
  border: 1px solid #e5e5e5;
  border-radius: 4px;
  flex-shrink: 0;
}

.token-description {
  color: #737373;
}

.token-error {
  margin: 0;
  white-space: pre-wrap;
  font: 400 12px/16px ui-monospace, Menlo, monospace;
  color: #dc2626;
}
</style>
