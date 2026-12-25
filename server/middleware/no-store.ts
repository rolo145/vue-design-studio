// Studio data is polled every 2 s. Without no-store the browser queues identical requests
// behind its cache lock and the board stays empty for a long time.
export default defineEventHandler((event) => {
  if (event.path.startsWith("/api/")) {
    setResponseHeader(event, "cache-control", "no-store");
  }
});
