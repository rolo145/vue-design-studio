// Generates system/theme/tokens.css from system/theme/tokens.json and its modes (system/theme/tokens.<mode>.json).
// The studio does the same on start and on every save of a token file; run this after editing tokens without it.
// Usage: npm run tokens
import { writeTokensCss } from "../shared/tokenFiles.ts";

const { written, errors } = writeTokensCss(process.cwd());
if (errors.length) {
  console.error("Invalid design tokens, system/theme/tokens.css not changed:");
  for (const error of errors) {
    console.error(`  ${error.path}: ${error.message}`);
  }
  process.exit(1);
}
console.log(written ? "system/theme/tokens.css written" : "No system/theme/tokens.json, nothing to generate.");
