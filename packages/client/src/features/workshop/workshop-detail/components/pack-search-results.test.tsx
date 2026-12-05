import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PackSearchResults } from "@/features/workshop/workshop-detail/components/pack-search-results";
import type { PackMod } from "@/features/workshop/workshop-pack/components/pack-list";
import { renderWith } from "@/test/render";

const STAMP = "2026-11-01T12:00:00.000Z";

function packRow(id: number, name: string, extra: Partial<PackMod> = {}) {
  return {
    id,
    origin: "import",
    createdAt: STAMP,
    required: true,
    project: {
      id: 500 + id,
      categories: [],
      summary: null,
      name,
      environment: "both",
      slug: `mod-${id}`,
      thumbnailUrl: null,
      classId: 6,
      websiteUrl: null,
      primaryAuthor: null,
      downloadCount: 10,
      dateReleased: STAMP,
      allowModDistribution: true,
      environmentSource: null,
    },
    updatedAt: STAMP,
    fileName: null,
    curseforgeProjectId: 500 + id,
    modpackId: 1,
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
    ...extra,
  } satisfies PackMod;
}

describe("PackSearchResults", () => {
  it("credits each pack mod by how it got into the pack", () => {
    renderWith(
      <PackSearchResults
        paginationKey="steam"
        mods={[
          packRow(1, "Create", { liveInVersion: "1.0.0" }),
          packRow(2, "Flywheel", {
            origin: "dependency",
            requiredBy: [
              { curseforgeProjectId: 501, name: "Create" },
              { curseforgeProjectId: 503, name: "Steam Rails" },
            ],
          }),
          packRow(3, "Steam Rails", {
            origin: "suggestion",
            suggestedByName: "Steve",
          }),
          packRow(4, "Ponder", { origin: "dependency" }),
          packRow(5, "JEI"),
        ]}
      />,
    );

    expect(screen.getByText("Added with 1.0.0")).toBeTruthy();
    expect(screen.getByText("Required by Create, Steam Rails")).toBeTruthy();
    expect(screen.getByText("Steve")).toBeTruthy();
    expect(screen.getByText("Required dependency")).toBeTruthy();
    expect(screen.getByText("Shipped with the pack")).toBeTruthy();
  });

  it("opens the CurseForge page of a row that has one", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { user } = renderWith(
      <PackSearchResults
        paginationKey="steam"
        mods={[
          packRow(1, "Create", {
            project: {
              ...packRow(1, "Create").project,
              websiteUrl: "https://www.curseforge.com/minecraft/mc-mods/create",
            },
          }),
          packRow(2, "Offline"),
        ]}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Create/ }));

    expect(open).toHaveBeenCalledWith(
      "https://www.curseforge.com/minecraft/mc-mods/create",
      "_blank",
      "noopener,noreferrer",
    );
    expect(screen.getByText("Offline").closest('[role="button"]')).toBeNull();
    open.mockRestore();
  });

  it("shows ten matches at a time", async () => {
    const { user } = renderWith(
      <PackSearchResults
        paginationKey="mod"
        mods={Array.from({ length: 13 }, (_, index) =>
          packRow(index + 1, `Mod ${index + 1}`),
        )}
      />,
    );
    expect(screen.queryByText("Mod 11")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Show 3 more" }));

    expect(screen.getByText("Mod 13")).toBeTruthy();
  });
});
