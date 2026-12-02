import { describe, expect, it } from "vitest";
import {
  sortByWeight,
  sumBoosts,
  sumWeights,
  weightShare,
} from "@/features/structure-packs/pool";
import type { PoolEntry } from "@/features/structure-packs/types";

function entry(id: number, weight: number, boostUnits = 0): PoolEntry {
  return {
    pack: {
      id,
      name: `Pack ${id}`,
      description: null,
      enabled: true,
      isActive: false,
      lastActivatedAt: null,
      installedFiles: null,
      deletedAt: null,
      createdAt: "2026-11-01T12:00:00.000Z",
      updatedAt: "2026-11-01T12:00:00.000Z",
      mods: [],
    },
    weight,
    boostUnits,
  };
}

describe("sortByWeight", () => {
  it("orders the heaviest pack first without touching the pool", () => {
    const pool = [entry(1, 10), entry(2, 30), entry(3, 20)];

    expect(sortByWeight(pool).map((item) => item.pack.id)).toEqual([2, 3, 1]);
    expect(pool.map((item) => item.pack.id)).toEqual([1, 2, 3]);
  });

  it("gives an empty list while the pool is loading", () => {
    expect(sortByWeight(undefined)).toEqual([]);
  });
});

describe("sumWeights and sumBoosts", () => {
  it("add up the whole pool", () => {
    const pool = [entry(1, 10, 2), entry(2, 30, 0), entry(3, 20, 5)];

    expect(sumWeights(pool)).toBe(60);
    expect(sumBoosts(pool)).toBe(7);
  });

  it("are zero while the pool is loading", () => {
    expect(sumWeights(undefined)).toBe(0);
    expect(sumBoosts(undefined)).toBe(0);
  });
});

describe("weightShare", () => {
  it("rounds the share of the total to a whole percent", () => {
    expect(weightShare(1, 3)).toBe(33);
    expect(weightShare(2, 3)).toBe(67);
  });

  it("is zero when the pool has no weight", () => {
    expect(weightShare(5, 0)).toBe(0);
  });
});
