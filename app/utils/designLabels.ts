import { formatTimeAgo } from "@vueuse/core";

export function timeAgo(updatedAt: number): string {
  return formatTimeAgo(new Date(updatedAt));
}
