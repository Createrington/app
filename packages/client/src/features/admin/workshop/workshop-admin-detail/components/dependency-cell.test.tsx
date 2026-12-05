import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DependencyCell } from "@/features/admin/workshop/workshop-admin-detail/components/dependency-cell";
import type { AdminWorkshopMod } from "@/features/admin/workshop/workshop-admin-detail/types";
import { ADMIN, renderWith } from "@/test/render";

type Dependency = AdminWorkshopMod["dependencies"][number];

const STAMP = "2026-11-01T12:00:00.000Z";

function dependency(extra: Partial<Dependency>): Dependency {
  return {
    curseforgeProjectId: 200,
    relationType: 3,
    name: "Flywheel",
    slug: "flywheel",
    thumbnailUrl: null,
    coverage: "published",
    requiredByCount: 1,
    ...extra,
  };
}

function mod(dependencies: Dependency[]): AdminWorkshopMod {
  return {
    id: 1,
    workshopId: 7,
    curseforgeProjectId: 101,
    submittedBy: "100000000000000001",
    status: "pending",
    note: null,
    reviewedBy: null,
    reviewedAt: null,
    rejectReason: null,
    rejectNote: null,
    fileId: null,
    fileName: null,
    fileReleaseType: null,
    fileChosen: false,
    required: false,
    discordThreadId: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    project: {
      id: 101,
      classId: 6,
      name: "Create",
      slug: "create",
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
    upvoteCount: 0,
    submitterName: null,
    submitterUuid: null,
    discordThreadUrl: null,
    dependencies,
    liveInVersion: null,
  };
}

describe("DependencyCell", () => {
  it("counts the dependencies when every required one is covered", () => {
    renderWith(
      <DependencyCell
        mod={mod([
          dependency({}),
          dependency({ curseforgeProjectId: 201, relationType: 2 }),
        ])}
      />,
      { user: ADMIN },
    );

    expect(screen.getByRole("button", { name: "2" })).toBeTruthy();
  });

  it("flags how many required dependencies are not covered yet", () => {
    renderWith(
      <DependencyCell
        mod={mod([
          dependency({ coverage: "missing" }),
          dependency({ curseforgeProjectId: 201, coverage: "rejected" }),
          dependency({ curseforgeProjectId: 202, coverage: "staged" }),
          dependency({
            curseforgeProjectId: 203,
            relationType: 2,
            coverage: "missing",
          }),
        ])}
      />,
      { user: ADMIN },
    );

    expect(screen.getByRole("button", { name: "+2" })).toBeTruthy();
  });

  it("lists required and optional dependencies with where each stands", async () => {
    const { user } = renderWith(
      <DependencyCell
        mod={mod([
          dependency({ requiredByCount: 3 }),
          dependency({
            curseforgeProjectId: 201,
            relationType: 2,
            name: null,
            coverage: "staged",
          }),
        ])}
      />,
      { user: ADMIN },
    );

    await user.click(screen.getByRole("button", { name: "2" }));

    expect(await screen.findByText("Required")).toBeTruthy();
    expect(screen.getByText("Optional")).toBeTruthy();
    expect(screen.getByText("Wanted by 3 mods")).toBeTruthy();
    expect(screen.getByText("In the pack")).toBeTruthy();
    expect(screen.getByText("Project #201")).toBeTruthy();
    expect(screen.getByText("Coming next update")).toBeTruthy();
  });
});
