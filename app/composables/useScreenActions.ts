import type { MaybeRefOrGetter } from "vue";

// The actions on one screen that the board's frames and the full view share.
export function useScreenActions(canvas: MaybeRefOrGetter<string>, screen: MaybeRefOrGetter<string>) {
  const toast = useToast();
  const path = computed(() => `${toValue(canvas)}/${toValue(screen)}`);

  async function copyLink() {
    try {
      const url = `/api/handoff/${encodePath(path.value)}`;
      const { text } = await $fetch<{ text: string }>(url, { query: { origin: location.origin } });
      await navigator.clipboard.writeText(text);
      toast.add({ title: "Link copied", color: "neutral" });
    } catch {
      toast.add({ title: "Could not copy the link", color: "error" });
    }
  }

  // The build takes a while, so the toast stays until the file is downloaded.
  const exporting = ref(false);

  async function exportHtml() {
    if (exporting.value) {
      return;
    }
    exporting.value = true;
    const exported = path.value;
    const name = exported.split("/").pop() ?? exported;
    const progress = toast.add({ title: `Exporting ${name}…`, description: "Building one HTML file of the screen.", color: "neutral", duration: 0 });
    try {
      const blob = await $fetch<Blob>(`/api/export/${encodePath(exported)}`, { method: "POST", body: {}, responseType: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${exported.replaceAll("/", "-")}.html`;
      link.click();
      URL.revokeObjectURL(url);
      toast.update(progress.id, { title: "HTML exported", description: link.download, duration: 5000 });
    } catch {
      toast.update(progress.id, { title: "Could not export the screen", description: undefined, color: "error", duration: 5000 });
    } finally {
      exporting.value = false;
    }
  }

  const copyLinkItem = { label: "Copy link", icon: "i-lucide-link", onSelect: () => void copyLink() };
  const exportItem = computed(() => ({ label: "Export HTML", icon: "i-lucide-download", disabled: exporting.value, onSelect: () => void exportHtml() }));

  return { copyLink, exportHtml, exporting, copyLinkItem, exportItem };
}
