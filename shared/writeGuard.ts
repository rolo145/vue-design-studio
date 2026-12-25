import { isLocalOrigin } from "./handoff";

// The studio API writes files the agent later reads and acts on (comments, board layout).
// Only the studio's own pages may write, and only under a loopback host name may anything be read: otherwise any website open in the browser could
// post to localhost and plant instructions for the agent.

export type WriteRequest = {
  method: string;
  host: string | undefined;
  origin: string | undefined;
  secFetchSite: string | undefined;
  contentType: string | undefined;
  hasBody: boolean;
};

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function isLoopbackHost(host: string): boolean {
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
}

export function isAllowedWrite(request: WriteRequest): boolean {
  // A foreign host name means DNS rebinding: a website reaching localhost under its own name. Refuse reads too.
  if (!request.host || !isLoopbackHost(request.host)) {
    return false;
  }
  if (READ_METHODS.has(request.method.toUpperCase())) {
    return true;
  }
  if (request.secFetchSite !== undefined && request.secFetchSite !== "same-origin") {
    return false;
  }
  if (request.origin !== undefined && !(isLocalOrigin(request.origin) && new URL(request.origin).host === request.host)) {
    return false;
  }
  // A JSON body cannot be sent cross-site without a CORS preflight, which the studio never answers.
  return !request.hasBody || (request.contentType ?? "").split(";")[0]?.trim().toLowerCase() === "application/json";
}
