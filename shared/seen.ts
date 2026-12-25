// What the designer has already looked at on a canvas: for each screen, the file time they saw.
export type Seen = Record<string, number>;
export type ScreenChange = "new" | "changed";

// Screens added or edited since the designer last looked. Without a record yet nothing counts as changed.
export function screenChanges(modified: Record<string, number>, seen: Seen | undefined): Record<string, ScreenChange> {
  if (!seen) {
    return {};
  }
  const changes: Record<string, ScreenChange> = {};
  for (const [screen, time] of Object.entries(modified)) {
    const last = seen[screen];
    if (last === undefined) {
      changes[screen] = "new";
    } else if (time > last) {
      changes[screen] = "changed";
    }
  }
  return changes;
}

// The record after the designer looked at some screens; screens that no longer exist are dropped.
export function markSeen(modified: Record<string, number>, seen: Seen | undefined, screens: string[]): Seen {
  const next: Seen = {};
  for (const [screen, time] of Object.entries(modified)) {
    const last = screens.includes(screen) ? time : seen?.[screen];
    if (last !== undefined) {
      next[screen] = last;
    }
  }
  return next;
}
