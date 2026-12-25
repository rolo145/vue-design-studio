import { describe, expect, it } from "vitest";
import { isAllowedWrite, type WriteRequest } from "../shared/writeGuard";

const studio: WriteRequest = {
  method: "POST",
  host: "localhost:3000",
  origin: "http://localhost:3000",
  secFetchSite: "same-origin",
  contentType: "application/json",
  hasBody: true,
};

describe("isAllowedWrite", () => {
  it("allows the studio's own JSON writes and every read", () => {
    expect(isAllowedWrite(studio)).toBeTruthy();
    expect(isAllowedWrite({ ...studio, method: "DELETE", contentType: undefined, hasBody: false })).toBeTruthy();
    expect(isAllowedWrite({ ...studio, method: "GET", origin: "https://evil.example", secFetchSite: "cross-site" })).toBeTruthy();
  });

  it("allows a local tool without browser headers", () => {
    expect(isAllowedWrite({ ...studio, origin: undefined, secFetchSite: undefined })).toBeTruthy();
  });

  it.each([
    ["another website", { origin: "https://evil.example", secFetchSite: "cross-site" }],
    ["another local port", { origin: "http://localhost:5173", secFetchSite: "same-site" }],
    ["a cross-site fetch without Origin", { origin: undefined, secFetchSite: "cross-site" }],
    ["DNS rebinding", { host: "evil.example:3000", origin: "http://evil.example:3000" }],
    ["a read through DNS rebinding", { method: "GET", host: "evil.example:3000", origin: undefined, secFetchSite: "same-origin" }],
    ["a text/plain body", { contentType: "text/plain" }],
    ["a form post", { contentType: "application/x-www-form-urlencoded" }],
  ])("refuses %s", (_name, change) => {
    expect(isAllowedWrite({ ...studio, ...change })).toBeFalsy();
  });
});
