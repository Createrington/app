import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PackStrip } from "@/features/workshop/components/pack-strip";
import { renderWith } from "@/test/render";

function mods(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    project: { name: `Mod ${index + 1}`, thumbnailUrl: null },
  }));
}

describe("PackStrip", () => {
  it("links to the workshop's pack page", () => {
    renderWith(
      <PackStrip slug="create-season" mods={mods(2)}>
        Already in the pack
      </PackStrip>,
    );

    expect(
      screen
        .getByRole("link", { name: /Browse the full pack/ })
        .getAttribute("href"),
    ).toBe("/workshop/create-season/pack");
  });

  it("shows four mods and counts the rest", () => {
    renderWith(
      <PackStrip slug="create-season" mods={mods(6)}>
        Pack
      </PackStrip>,
    );

    expect(screen.getByTitle("Mod 4")).toBeTruthy();
    expect(screen.queryByTitle("Mod 5")).toBeNull();
    expect(screen.getByText("+2")).toBeTruthy();
  });

  it("counts the rest from the pack total when only a sample is given", () => {
    renderWith(
      <PackStrip slug="create-season" mods={mods(3)} totalCount={40}>
        Pack
      </PackStrip>,
    );

    expect(screen.getByText("+37")).toBeTruthy();
  });
});
