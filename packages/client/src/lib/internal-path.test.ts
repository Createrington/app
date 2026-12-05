import { describe, expect, it } from "vitest";
import { isInternalPath } from "@/lib/internal-path";

describe("isInternalPath", () => {
  it.each(["/", "/admin/players", "/players?tab=bans#top"])(
    "accepts the same-site path %s",
    (path) => {
      expect(isInternalPath(path)).toBe(true);
    },
  );

  it.each([
    "//evil.example",
    "/\\evil.example",
    "https://evil.example/",
    "admin",
    "",
  ])("refuses %s, which could leave the site", (path) => {
    expect(isInternalPath(path)).toBe(false);
  });
});
