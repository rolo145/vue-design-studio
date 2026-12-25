// round.json with one change made, other fields kept as they were.
// Throws when the file is not a JSON object, so a broken file is never overwritten.
export function editRoundJson(text: string | null, edit: (record: Record<string, unknown>) => Record<string, unknown>): string {
  const data: unknown = text === null ? {} : JSON.parse(text);
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error("round.json is not an object.");
  }
  return `${JSON.stringify(edit({ ...data as Record<string, unknown> }), null, 2)}\n`;
}
