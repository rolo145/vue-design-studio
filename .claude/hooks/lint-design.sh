#!/bin/sh
# After the agent edits a .vue file in designs/ or system/, lint it against the design system rules.
# Exit code 2 sends the errors back to the agent so it fixes them before going on.
# The studio is found from this script's own location, so the hook also works when Claude
# runs from a folder above the studio (the app + studio workspace).

studio=$(cd "$(dirname "$0")/../.." && pwd -P) || exit 0

file=$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const i=JSON.parse(s).tool_input||{};process.stdout.write(i.file_path||"")}catch{}})')
[ -f "$file" ] || exit 0
file=$(cd "$(dirname "$file")" && printf '%s/%s' "$(pwd -P)" "$(basename "$file")")

case "$file" in
  "$studio"/designs/*.vue|"$studio"/system/*.vue) ;;
  *) exit 0 ;;
esac

cd "$studio" || exit 0
if ! output=$(node_modules/.bin/vue-lint "$file" 2>&1); then
  printf '%s\n\nThis design breaks the design system rules (system/guides/RULES.md). Fix it with system components and theme tokens; do not disable the rule.\n' "$output" >&2
  exit 2
fi
