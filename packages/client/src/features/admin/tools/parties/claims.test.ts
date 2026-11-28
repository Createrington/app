import { describe, expect, it } from "vitest";
import {
  blockContains,
  blockKey,
  blockMatches,
  parseCoordinateSearch,
  type ClaimBlock,
} from "@/features/admin/tools/parties/claims";

const OWNER = "8667ba71-b85a-4004-af54-457a9734eed7";

const BASE: ClaimBlock = {
  dimension: "minecraft:overworld",
  ownerUuid: OWNER,
  chunkCount: 3,
  forceloadCount: 1,
  minX: 0,
  maxX: 1,
  minZ: -1,
  maxZ: 0,
  chunks: [
    { x: 0, z: -1, forceloaded: false },
    { x: 0, z: 0, forceloaded: true },
    { x: 1, z: 0, forceloaded: false },
  ],
  party: {
    id: 7,
    name: "Brass Works",
    tag: "BRW",
    tagCode: "brw",
    color: 0xffaa00,
    ownerName: "Steve",
  },
};

const ORPHAN: ClaimBlock = { ...BASE, party: null };

describe("blockKey", () => {
  it("names a block by its dimension, owner and first chunk", () => {
    expect(blockKey(BASE)).toBe(`minecraft:overworld:${OWNER}:0:-1`);
  });
});

describe("parseCoordinateSearch", () => {
  it("turns two block coordinates into the chunk they fall in", () => {
    expect(parseCoordinateSearch("40 -20")).toEqual({ chunkX: 2, chunkZ: -2 });
  });

  it("accepts coordinates written with axis labels", () => {
    expect(parseCoordinateSearch("x=17, z:-1")).toEqual({
      chunkX: 1,
      chunkZ: -1,
    });
  });

  it("is not a coordinate search with one number or with words", () => {
    expect(parseCoordinateSearch("120")).toBeNull();
    expect(parseCoordinateSearch("brass works")).toBeNull();
    expect(parseCoordinateSearch("1 2 3")).toBeNull();
  });
});

describe("blockContains", () => {
  it("finds a chunk that belongs to the block", () => {
    expect(blockContains(BASE, 1, 0)).toBe(true);
  });

  it("misses a chunk inside the bounds that is not claimed", () => {
    expect(blockContains(BASE, 1, -1)).toBe(false);
  });

  it("misses a chunk outside the bounds", () => {
    expect(blockContains(BASE, 5, 0)).toBe(false);
  });
});

describe("blockMatches", () => {
  it("matches every block on an empty search", () => {
    expect(blockMatches(BASE, "   ")).toBe(true);
  });

  it("matches the party name, tag and owner without caring about case", () => {
    expect(blockMatches(BASE, "brass")).toBe(true);
    expect(blockMatches(BASE, "brw")).toBe(true);
    expect(blockMatches(BASE, "STEVE")).toBe(true);
    expect(blockMatches(BASE, "alex")).toBe(false);
  });

  it("matches a block without a party by its owner uuid or as no party", () => {
    expect(blockMatches(ORPHAN, "no party")).toBe(true);
    expect(blockMatches(ORPHAN, "8667BA71")).toBe(true);
    expect(blockMatches(ORPHAN, "brass")).toBe(false);
  });

  it("matches by the coordinates of a claimed chunk", () => {
    expect(blockMatches(BASE, "20 5")).toBe(true);
    expect(blockMatches(BASE, "20 -20")).toBe(false);
  });
});
