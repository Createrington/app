import { describe, expect, it } from "vitest";
import { moveItem } from "@/lib/move-item";

describe("moveItem", () => {
  it("swaps an item with its neighbour in the given direction", () => {
    expect(moveItem(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 1, 1)).toEqual(["a", "c", "b"]);
  });

  it("leaves the original list untouched", () => {
    const items = ["a", "b"];

    moveItem(items, 0, 1);

    expect(items).toEqual(["a", "b"]);
  });

  it("returns the same list when the item is already at that edge", () => {
    const items = ["a", "b"];

    expect(moveItem(items, 0, -1)).toBe(items);
    expect(moveItem(items, 1, 1)).toBe(items);
  });
});
