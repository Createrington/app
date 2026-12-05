import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  PackList,
  type PackMod,
} from "@/features/workshop/workshop-pack/components/pack-list";
import { renderWith } from "@/test/render";

function packMod(
  id: number,
  name: string,
  overrides: Partial<PackMod> = {},
  project: Partial<PackMod["project"]> = {},
): PackMod {
  return {
    id,
    origin: "import",
    createdAt: "2026-11-01T12:00:00.000Z",
    updatedAt: "2026-11-01T12:00:00.000Z",
    required: false,
    project: {
      id: id + 1000,
      name,
      slug: name.toLowerCase(),
      categories: [{ name: "Technology" }],
      summary: "Moves things around",
      environment: "both",
      thumbnailUrl: null,
      classId: 6,
      websiteUrl: `https://www.curseforge.com/minecraft/mc-mods/${id}`,
      primaryAuthor: "simibubi",
      downloadCount: 0,
      dateReleased: null,
      allowModDistribution: null,
      environmentSource: null,
      ...project,
    },
    fileName: null,
    curseforgeProjectId: id + 1000,
    modpackId: 3,
    workshopModId: null,
    addedBy: null,
    fileId: null,
    fileReleaseType: null,
    liveAt: null,
    liveInVersion: null,
    droppedFromManifestAt: null,
    upvoteCount: null,
    suggestedByName: null,
    requiredBy: [],
    suggestionWorkshopId: null,
    suggestionWorkshopName: null,
    ...overrides,
  };
}

const VOTED = packMod(1, "Create", {
  origin: "suggestion",
  suggestedByName: "Alex",
});
const BASE = packMod(2, "Sodium", { suggestedByName: "Admin" });

describe("PackList", () => {
  it("shows the author and first category of each mod in the list", () => {
    renderWith(<PackList mods={[VOTED]} view="list" />);

    expect(screen.getByText("by simibubi · Technology")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "View on CurseForge" })
        .getAttribute("href"),
    ).toBe("https://www.curseforge.com/minecraft/mc-mods/1");
  });

  it("credits only the player who got a mod voted in", () => {
    renderWith(<PackList mods={[VOTED, BASE]} view="list" />);

    expect(screen.getByText("Alex")).toBeTruthy();
    expect(screen.queryByText("Admin")).toBeNull();
  });

  it("drops the byline when the mod has no author or category", () => {
    renderWith(
      <PackList
        mods={[
          packMod(3, "Quark", {}, { primaryAuthor: null, categories: [] }),
        ]}
        view="list"
      />,
    );

    expect(screen.getByText("Quark")).toBeTruthy();
    expect(screen.queryByText(/^by /)).toBeNull();
  });

  it("shows the summary and credit on a grid card", () => {
    renderWith(<PackList mods={[VOTED]} view="grid" />);

    expect(screen.getByText("Moves things around")).toBeTruthy();
    expect(screen.getByText("by simibubi")).toBeTruthy();
    expect(screen.getByText("Technology")).toBeTruthy();
    expect(screen.getByText("Alex")).toBeTruthy();
  });

  it("leaves out a website that is not an http link", () => {
    renderWith(
      <PackList
        mods={[packMod(4, "Botania", {}, { websiteUrl: "ftp://example" })]}
        view="grid"
      />,
    );

    expect(
      screen.queryByRole("link", { name: "View on CurseForge" }),
    ).toBeNull();
  });
});
