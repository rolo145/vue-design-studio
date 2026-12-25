import { editRoundJson } from "./roundFile";

// Where a screen stands after the designer looked at it. Kept in its round's round.json under "status".
export const SCREEN_STATUSES = ["chosen", "approved", "rejected"] as const;
export type ScreenStatus = typeof SCREEN_STATUSES[number];

export const STATUS_LABELS: Record<ScreenStatus, string> = {
  chosen: "Chosen",
  approved: "Approved",
  rejected: "Rejected",
};

export function isScreenStatus(value: unknown): value is ScreenStatus {
  return typeof value === "string" && (SCREEN_STATUSES as readonly string[]).includes(value);
}

// round.json with one screen's status set, or removed when status is null. Other fields stay as they were.
export function withScreenStatus(text: string | null, screen: string, status: ScreenStatus | null): string {
  return editRoundJson(text, (record) => {
    const current = typeof record.status === "object" && record.status !== null && !Array.isArray(record.status) ?
      { ...record.status as Record<string, unknown> } :
      {};
    if (status) {
      current[screen] = status;
    } else {
      delete current[screen];
    }
    const rest = Object.fromEntries(Object.entries(record).filter(([key]) => key !== "status"));
    return Object.keys(current).length > 0 ? { ...rest, status: current } : rest;
  });
}
