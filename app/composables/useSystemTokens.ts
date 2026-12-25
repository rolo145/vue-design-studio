import { tokenSetFromFiles } from "../../shared/tokens";

// The design system's tokens, resolved: { set: null, error: null } when it has no system/theme/tokens.json.
export function useSystemTokens() {
  return tokenSetFromFiles(systemTokenFiles);
}
