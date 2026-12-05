import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CurrentPackTable } from "@/features/admin/workshop/workshop-admin-detail/components/in-pack/current-pack-table";
import type { PackMod } from "@/features/admin/workshop/workshop-admin-detail/types";
import { ADMIN, renderWith } from "@/test/render";

const STAMP = "2026-11-01T12:00:00.000Z";

function packMod(
  id: number,
  name: string,
  extra: Partial<PackMod> = {},
): PackMod {
  return {
    id,
    modpackId: 3,
    curseforgeProjectId: 100 + id,
    origin: "import",
    workshopModId: null,
    addedBy: null,
    fileId: null,
    fileName: null,
    fileReleaseType: null,
    required: true,
    liveAt: STAMP,
    liveInVersion: "3.1.0",
    droppedFromManifestAt: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    project: {
      id: 100 + id,
      classId: 6,
      name,
      slug: name.toLowerCase(),
      summary: null,
      thumbnailUrl: null,
      websiteUrl: null,
      primaryAuthor: null,
      downloadCount: 1000,
      dateReleased: STAMP,
      allowModDistribution: true,
      categories: [],
      environment: "both",
      environmentSource: "manual",
    },
    suggestedByName: null,
    upvoteCount: null,
    requiredBy: [],
    suggestionWorkshopId: null,
    suggestionWorkshopName: null,
    ...extra,
  };
}

const ROWS = [
  packMod(1, "Create"),
  packMod(2, "Sodium", {
    origin: "suggestion",
    suggestedByName: "Steve",
    suggestionWorkshopId: 7,
    liveAt: null,
    liveInVersion: null,
  }),
  packMod(3, "Flywheel", {
    origin: "dependency",
    requiredBy: [{ curseforgeProjectId: 101, name: "Create" }],
    liveAt: null,
    liveInVersion: null,
    droppedFromManifestAt: STAMP,
  }),
  packMod(4, "Iris", {
    origin: "suggestion",
    suggestionWorkshopId: 2,
    suggestionWorkshopName: "Old Season",
    required: false,
  }),
];

function renderTable(
  rows: PackMod[],
  extra: { query?: string; unlinked?: boolean } = {},
) {
  return renderWith(
    <CurrentPackTable
      workshopId={7}
      rows={rows}
      query={extra.query ?? ""}
      isLoading={false}
      error={null}
      onRetry={vi.fn()}
      envDisplay={new Map()}
      onSetEnvironment={vi.fn()}
      unlinked={extra.unlinked ?? false}
      title="Published Pack"
      action={<button type="button">Check</button>}
    />,
    { user: ADMIN },
  );
}

function rowOf(name: string) {
  const row = screen.getAllByText(name)[0].closest("tr");
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

describe("CurrentPackTable", () => {
  it("credits each member by where it came from", () => {
    renderTable(ROWS);

    expect(screen.getByText("Published Pack (4)")).toBeTruthy();
    expect(within(rowOf("Create")).getByText("Pack Import")).toBeTruthy();
    expect(within(rowOf("Create")).getByText("Added with 3.1.0")).toBeTruthy();
    expect(within(rowOf("Sodium")).getByText(/Suggested by/)).toBeTruthy();
    expect(
      within(rowOf("Flywheel")).getByText("Required by Create"),
    ).toBeTruthy();
    expect(within(rowOf("Iris")).getByText("from Old Season")).toBeTruthy();
    expect(
      within(rowOf("Iris")).getByText("Suggested by a player"),
    ).toBeTruthy();
  });

  it("shows whether each member is live, awaiting or dropped", () => {
    renderTable(ROWS);

    expect(within(rowOf("Create")).getByText("3.1.0")).toBeTruthy();
    expect(within(rowOf("Sodium")).getByText("Awaiting")).toBeTruthy();
    expect(within(rowOf("Flywheel")).getByText("Dropped")).toBeTruthy();
  });

  it("finds disabled members by searching for the disabled label", () => {
    renderTable(ROWS, { query: "disabled" });

    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(rowOf("Iris")).toBeTruthy();
  });

  it("says when nothing is published or imported yet", () => {
    const { unmount } = renderTable([]);
    expect(screen.getByText("Nothing published yet")).toBeTruthy();
    unmount();

    renderTable([], { unlinked: true });
    expect(screen.getByText("Nothing imported yet")).toBeTruthy();
  });

  it("says when nothing matches the search", () => {
    renderTable(ROWS, { query: "zzz" });

    expect(screen.getByText("No mods match your search")).toBeTruthy();
  });
});
