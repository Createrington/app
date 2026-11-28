import { describe, expect, it } from "vitest";
import {
  bluemapUrl,
  chunkBluemapUrl,
  chunkCenterToBlock,
  chunkTpCommand,
  formatDimension,
  tpCommand,
} from "@/lib/minecraft";

describe("formatDimension", () => {
  it("names the vanilla dimensions", () => {
    expect(formatDimension("minecraft:overworld")).toBe("Overworld");
    expect(formatDimension("minecraft:the_nether")).toBe("Nether");
    expect(formatDimension("minecraft:the_end")).toBe("The End");
  });

  it("turns a modded dimension id into words", () => {
    expect(formatDimension("ad_astra:moon_orbit")).toBe("Moon Orbit");
  });

  it("says Unknown without a dimension", () => {
    expect(formatDimension(null)).toBe("Unknown");
    expect(formatDimension(undefined)).toBe("Unknown");
    expect(formatDimension("")).toBe("Unknown");
  });
});

describe("chunkCenterToBlock", () => {
  it("finds the block in the middle of a chunk", () => {
    expect(chunkCenterToBlock(0)).toBe(8);
    expect(chunkCenterToBlock(3)).toBe(56);
    expect(chunkCenterToBlock(-1)).toBe(-8);
  });
});

describe("teleport commands", () => {
  it("teleports into the given dimension", () => {
    expect(tpCommand("minecraft:the_nether", 1, 64, -2)).toBe(
      "/execute in minecraft:the_nether run tp @s 1 64 -2",
    );
  });

  it("teleports to the middle of a chunk at height 100", () => {
    expect(chunkTpCommand("minecraft:overworld", 2, -3)).toBe(
      "/execute in minecraft:overworld run tp @s 40 100 -40",
    );
  });
});

describe("bluemapUrl", () => {
  it("opens the overworld at the position with the default distance", () => {
    expect(bluemapUrl("minecraft:overworld", 10, 70, -20)).toBe(
      "/blue-map#world:10:70:-20:1500:0:0:0:0:perspective",
    );
  });

  it("picks the nether and end worlds and takes a distance", () => {
    expect(bluemapUrl("minecraft:the_nether", 0, 0, 0)).toBe(
      "/blue-map#world_the_nether:0:0:0:1500:0:0:0:0:perspective",
    );
    expect(bluemapUrl("minecraft:the_end", 1, 2, 3, { distance: 300 })).toBe(
      "/blue-map#world_the_end:1:2:3:300:0:0:0:0:perspective",
    );
  });

  it("opens the middle of a chunk, at height 100 unless told otherwise", () => {
    expect(chunkBluemapUrl("minecraft:overworld", 1, 1)).toBe(
      "/blue-map#world:24:100:24:1500:0:0:0:0:perspective",
    );
    expect(
      chunkBluemapUrl("minecraft:overworld", 0, 0, { y: 12, distance: 50 }),
    ).toBe("/blue-map#world:8:12:8:50:0:0:0:0:perspective");
  });
});
