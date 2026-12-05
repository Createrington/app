import { describe, expect, it } from "vitest";
import { playerAvatarUrl, playerPoseUrl } from "@/lib/player-images";

describe("playerAvatarUrl", () => {
  it("points at the skin avatar of the player", () => {
    expect(playerAvatarUrl("Steve")).toBe("/api/skin/Steve/avatar");
  });

  it("asks for a size when one is given", () => {
    expect(playerAvatarUrl("Steve", 64)).toBe("/api/skin/Steve/avatar?size=64");
  });

  it("escapes characters that would break the path", () => {
    expect(playerAvatarUrl("a/b c")).toBe("/api/skin/a%2Fb%20c/avatar");
  });
});

describe("playerPoseUrl", () => {
  it("points at the pose render of the player", () => {
    expect(playerPoseUrl("Steve", "cheer")).toBe("/api/skin/Steve/pose/cheer");
  });
});
