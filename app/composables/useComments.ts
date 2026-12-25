import { numberComments, type Comment, type CommentDraft, type CommentStatus } from "../../shared/comments";

const POLL_INTERVAL_MS = 2000;

// Comments of one canvas. Polled like the board, so the agent's replies and resolutions appear on their own.
export function useComments(path: Ref<string>) {
  const comments = ref<Comment[]>([]);
  const toast = useToast();

  const url = () => `/api/comments/${encodePath(path.value)}`;
  const numbers = computed(() => numberComments(comments.value));

  async function refresh() {
    const requested = path.value;
    try {
      const result = await $fetch<{ comments: Comment[] }>(url());
      if (requested === path.value) {
        comments.value = result.comments;
      }
    } catch {
      // A missing or broken file shows no pins; the board reports folder errors itself.
    }
  }

  async function run(action: () => Promise<unknown>, failure: string) {
    try {
      await action();
    } catch {
      toast.add({ title: failure, color: "error" });
    }
    await refresh();
  }

  const add = (draft: CommentDraft) => run(() => $fetch(url(), { method: "POST", body: draft }), "Could not save the comment");
  const setStatus = (id: string, status: CommentStatus) => run(() => $fetch(url(), { method: "PATCH", body: { id, status } }), "Could not update the comment");
  const remove = (id: string) => run(() => $fetch(url(), { method: "DELETE", query: { id } }), "Could not delete the comment");

  watch(path, () => {
    comments.value = [];
    void refresh();
  });
  useIntervalFn(refresh, POLL_INTERVAL_MS, { immediateCallback: true });

  return { comments, numbers, add, setStatus, remove };
}
