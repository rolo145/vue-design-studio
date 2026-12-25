#!/usr/bin/env node
// Before the agent ends its turn, every canvas with rounds must have log.md with a section per round
// ("## 02-logo · Logo"), as the design-iteration skill asks. Exit code 2 sends the gaps back to the
// agent so it writes them before stopping. The studio is found from this script's own location.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROUND = /^\d{2,}(-.+)?$/;
const visible = (name) => !name.startsWith(".") && !name.startsWith("_");

function directories(dir) {
  return readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory() && visible(entry.name)).map((entry) => entry.name).sort();
}

function hasScreens(dir) {
  return readdirSync(dir, { withFileTypes: true }).some((entry) => entry.isFile() && entry.name.endsWith(".vue") && visible(entry.name));
}

// Every canvas under designs/ whose log.md is missing or lacks a section for one of its rounds.
export function findMissingLogs(designsDir) {
  if (!existsSync(designsDir)) {
    return [];
  }
  const gaps = [];
  const walk = (dir) => {
    const children = directories(dir);
    const rounds = children.filter((name) => ROUND.test(name) && hasScreens(join(dir, name)));
    if (rounds.length > 0) {
      const logFile = join(dir, "log.md");
      const headings = existsSync(logFile)
        ? readFileSync(logFile, "utf8").split("\n").filter((line) => line.startsWith("## ")).map((line) => line.slice(3).split(/\s/)[0])
        : null;
      const missing = headings ? rounds.filter((round) => !headings.includes(round)) : rounds;
      if (missing.length > 0) {
        gaps.push({ canvas: relative(designsDir, dir), log: headings !== null, missing });
      }
    }
    children.filter((name) => !ROUND.test(name)).forEach((name) => walk(join(dir, name)));
  };
  walk(designsDir);
  return gaps;
}

export function describeGaps(gaps) {
  return gaps.map((gap) => gap.log
    ? `designs/${gap.canvas}/log.md has no section for round ${gap.missing.join(", ")}.`
    : `designs/${gap.canvas} has no log.md (rounds ${gap.missing.join(", ")}).`).join("\n");
}

function readStdin() {
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  // A second stop in a row means the agent was already told; let it end instead of looping.
  if (readStdin().stop_hook_active) {
    process.exit(0);
  }
  const studio = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const gaps = findMissingLogs(join(studio, "designs"));
  if (gaps.length > 0) {
    process.stderr.write(`${describeGaps(gaps)}\n\nWrite the missing log sections as the design-iteration skill describes (Asked, Tried, Chosen, in the designer's language) before you finish.\n`);
    process.exit(2);
  }
}
