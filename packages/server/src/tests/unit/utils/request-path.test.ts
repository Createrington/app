import { describe, it, expect } from "vitest";
import { hasAmbiguousPath } from "@/utils/request-path";

describe("hasAmbiguousPath", () => {
  it.each([
    "/trpc/../api/launcher/auth/x",
    "/trpc/%2e%2e/api/launcher/auth/x",
    "/trpc/%2E%2E/api/launcher/auth/x",
    "/trpc/x/..%2f..%2fapi/launcher/auth/x",
    "/trpc/x/..%2F..%2Fapi/launcher/auth/x",
    "/socket.io/../api/launcher/auth/",
    "/api/./launcher",
    "/api/launcher/..",
    "/..",
    "//api/launcher/packs",
    "/api//launcher/packs",
    "/api\\launcher\\packs",
    "/api/launcher%5cpacks",
  ])("flags %s", (url) => {
    expect(hasAmbiguousPath(url)).toBe(true);
  });

  it.each([
    "/",
    "/trpc/servers.list,players.list?batch=1&input=%7B%7D",
    "/api/launcher/packs",
    "/api/launcher/packs/",
    "/api/launcher/updates/windows-x86_64/0.6.3",
    "/api/launcher/updates/windows-x86_64/0.7.0-dev.4",
    "/api/skin/Steve/avatar",
    "/socket.io/?EIO=4&transport=polling",
    "/api/launcher/content/search?query=../../etc%2fpasswd",
    "/assets/index-abc.js",
    "/.well-known/security.txt",
  ])("passes %s", (url) => {
    expect(hasAmbiguousPath(url)).toBe(false);
  });
});
