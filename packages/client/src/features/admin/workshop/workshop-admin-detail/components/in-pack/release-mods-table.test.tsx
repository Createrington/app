import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReleaseModsTable } from "@/features/admin/workshop/workshop-admin-detail/components/in-pack/release-mods-table";
import type { ReleaseMod } from "@/features/admin/workshop/workshop-admin-detail/types";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

function releaseMod(
  id: number,
  name: string,
  extra: Partial<ReleaseMod> = {},
): ReleaseMod {
  return {
    curseforgeProjectId: id,
    fileId: 5000 + id,
    fileName: `${name.toLowerCase()}.jar`,
    displayName: null,
    fileReleaseType: 1,
    fileDate: "2026-11-01T12:00:00.000Z",
    required: true,
    classId: 6,
    projectName: name,
    projectSlug: name.toLowerCase(),
    thumbnailUrl: null,
    websiteUrl: null,
    ...extra,
  };
}

function renderTable(answer: unknown, query = "") {
  return renderWith(
    <ReleaseModsTable
      releaseId={11}
      query={query}
      title="Published Pack"
      action={null}
    />,
    { user: ADMIN, answers: { "admin.modpacks.listReleaseMods": answer } },
  );
}

describe("ReleaseModsTable", () => {
  it("lists what a recorded build shipped", async () => {
    const { backend } = renderTable([
      releaseMod(1, "Create"),
      releaseMod(2, "Faithful", {
        fileName: null,
        displayName: "Faithful 32x",
        classId: 12,
      }),
      releaseMod(3, "Jade", { fileName: null }),
    ]);

    expect(await screen.findByText("create.jar")).toBeTruthy();
    expect(screen.getByText("Published Pack (3)")).toBeTruthy();
    expect(screen.getByText("Faithful 32x")).toBeTruthy();
    expect(screen.getByText("File #5003")).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.listReleaseMods")).toEqual([
      { releaseId: 11 },
    ]);
  });

  it("searches by name, file and project kind", async () => {
    renderTable(
      [releaseMod(1, "Create"), releaseMod(2, "Faithful", { classId: 12 })],
      "resource",
    );

    expect(await screen.findByText("faithful.jar")).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(2);
  });

  it("says when a build recorded no mods", async () => {
    renderTable([]);

    expect(
      await screen.findByText("This release recorded no mods"),
    ).toBeTruthy();
  });

  it("shows why the build could not be loaded", async () => {
    renderTable(fails("NOT_FOUND", "Release not found"));

    expect(await screen.findByText("Release not found")).toBeTruthy();
  });
});
