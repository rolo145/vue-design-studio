import { isAllowedWrite } from "../../shared/writeGuard";

export default defineEventHandler((event) => {
  if (!event.path.startsWith("/api/")) {
    return;
  }
  const headers = event.node.req.headers;
  const length = Number(headers["content-length"] ?? 0);
  const allowed = isAllowedWrite({
    method: event.method,
    host: headers.host,
    origin: headers.origin,
    secFetchSite: headers["sec-fetch-site"] as string | undefined,
    contentType: headers["content-type"],
    hasBody: length > 0 || headers["transfer-encoding"] !== undefined,
  });
  if (!allowed) {
    throw createError({ statusCode: 403, statusMessage: "Only the studio itself can change data." });
  }
});
