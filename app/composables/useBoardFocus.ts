export const useBoardFocus = createSharedComposable(() => {
  const request = ref<{ id: string; count: number }>({ id: "", count: 0 });

  function requestFocus(frameId: string) {
    request.value = { id: frameId, count: request.value.count + 1 };
  }

  return { request, requestFocus };
});
