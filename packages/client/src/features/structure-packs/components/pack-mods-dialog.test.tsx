import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PackModsDialog } from "@/features/structure-packs/components/pack-mods-dialog";
import type { PoolMod } from "@/features/structure-packs/types";
import { renderWith } from "@/test/render";

const MODS: PoolMod[] = [
  {
    id: 1,
    packId: 7,
    curseforgeModId: 100,
    curseforgeFileId: 200,
    fileName: "glaciers-1.0.jar",
    modName: "Glaciers",
    modUrl: "https://www.curseforge.com/minecraft/mc-mods/glaciers",
    thumbnailUrl: null,
    createdAt: "2026-11-01T12:00:00.000Z",
  },
  {
    id: 2,
    packId: 7,
    curseforgeModId: 101,
    curseforgeFileId: 201,
    fileName: "snowdrift-2.1.jar",
    modName: "Snowdrift",
    modUrl: null,
    thumbnailUrl: null,
    createdAt: "2026-11-01T12:00:00.000Z",
  },
];

describe("PackModsDialog", () => {
  it("lists every mod with its file and counts them", () => {
    renderWith(
      <PackModsDialog
        open
        onOpenChange={vi.fn()}
        packName="Frozen Wastes"
        mods={MODS}
      />,
    );

    expect(screen.getByRole("heading", { name: "Frozen Wastes" })).toBeTruthy();
    expect(screen.getByText("2 mods included in this dimension")).toBeTruthy();
    expect(screen.getByText("glaciers-1.0.jar")).toBeTruthy();
    expect(screen.getByText("Snowdrift")).toBeTruthy();
  });

  it("links only the mods that have a CurseForge page", () => {
    renderWith(
      <PackModsDialog
        open
        onOpenChange={vi.fn()}
        packName="Frozen Wastes"
        mods={MODS}
      />,
    );

    const links = screen.getAllByRole("link", { name: "CurseForge" });
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe(MODS[0].modUrl);
  });

  it("says when a dimension has no mods yet", () => {
    renderWith(
      <PackModsDialog
        open
        onOpenChange={vi.fn()}
        packName="Frozen Wastes"
        mods={[]}
      />,
    );

    expect(screen.getByText("No mods in this dimension yet")).toBeTruthy();
    expect(screen.getByText("0 mods included in this dimension")).toBeTruthy();
  });
});
