// Rules taken from Design Studio (MIT): the number of live frames is limited and they are added gradually,
// so panning the board does not stutter.
export const MAX_LIVE = 30;
export const MAX_LOADING = 3;
// One frame at most is added per tick, also when several could load.
export const MOUNT_TICK_MS = 50;
// A frame that never reports its load (a broken page) must not hold a place forever.
export const LOAD_TIMEOUT_MS = 5000;
export const EVICT_GRACE_MS = 5000;

// The next frame starts when fewer than MAX_LOADING still load, so a fast machine does not wait for a timer
// and a slow one is not flooded. Forgets the frames that no longer load.
export function canMount(loading: Map<string, number>, live: Set<string>, now: number): boolean {
  for (const [id, since] of loading) {
    if (!live.has(id) || now - since >= LOAD_TIMEOUT_MS) {
      loading.delete(id);
    }
  }
  return loading.size < MAX_LOADING;
}

export function pickEvictions(args: {
  lastSeen: Map<string, number>;
  visible: Set<string>;
  onBoard: Set<string>;
  now: number;
  incoming?: number;
}): string[] {
  const { lastSeen, visible, onBoard, now, incoming = 0 } = args;
  const gone = [...lastSeen.keys()].filter((id) => !onBoard.has(id));
  const excess = lastSeen.size - gone.length - MAX_LIVE + incoming;
  if (excess <= 0) {
    return gone;
  }
  const oldest = [...lastSeen.entries()]
    .filter(([id, seen]) => onBoard.has(id) && !visible.has(id) && now - seen >= EVICT_GRACE_MS)
    .sort((a, b) => a[1] - b[1])
    .slice(0, excess)
    .map(([id]) => id);
  return [...gone, ...oldest];
}
