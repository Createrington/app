import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DependenciesTab } from "@/features/admin/workshop/workshop-admin-detail/components/tabs/DependenciesTab";
import type { WorkshopDependency } from "@/features/admin/workshop/workshop-admin-detail/types";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

function dependency(
  id: number,
  name: string,
  extra: Partial<WorkshopDependency> = {},
): WorkshopDependency {
  return {
    curseforgeProjectId: id,
    classId: 6,
    name,
    slug: name.toLowerCase(),
    thumbnailUrl: null,
    coverage: "published",
    requiredBy: [{ curseforgeProjectId: 900, name: "Create" }],
    optionalByCount: 0,
    shippingDemand: 1,
    ...extra,
  };
}

const ROWS = [
  dependency(1, "Architectury"),
  dependency(2, "Flywheel", { coverage: "missing", shippingDemand: 3 }),
  dependency(3, "Cloth Config", {
    coverage: "missing",
    requiredBy: [],
    optionalByCount: 2,
  }),
];

function renderTab(answer: unknown = ROWS, search = "") {
  const onAddProject = vi.fn();
  const rendered = renderWith(
    <DependenciesTab
      workshopId={7}
      search={search}
      onSearchChange={vi.fn()}
      onAddProject={onAddProject}
      busyProjectId={null}
    />,
    { user: ADMIN, answers: { "admin.workshops.listDependencies": answer } },
  );
  return { ...rendered, onAddProject };
}

function rowNames() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}

describe("DependenciesTab", () => {
  it("puts uncovered required dependencies first", async () => {
    const { backend } = renderTab();

    await screen.findByText("Flywheel");

    expect(rowNames()).toEqual([
      expect.stringContaining("Flywheel"),
      expect.stringContaining("Architectury"),
      expect.stringContaining("Cloth Config"),
    ]);
    expect(backend.inputsOf("admin.workshops.listDependencies")).toEqual([
      { workshopId: 7 },
    ]);
  });

  it("says who needs each dependency and how much", async () => {
    renderTab();

    const flywheel = (await screen.findByText("Flywheel")).closest("tr")!;
    expect(within(flywheel).getByText("Create")).toBeTruthy();
    expect(
      within(flywheel).getByText("wanted by 3 shipping mods"),
    ).toBeTruthy();
    const cloth = screen.getByText("Cloth Config").closest("tr")!;
    expect(within(cloth).getByText("Optional only")).toBeTruthy();
    expect(within(cloth).getByText("+2 optional")).toBeTruthy();
  });

  it("offers to add a missing dependency to the workshop", async () => {
    const { user, onAddProject } = renderTab();

    const flywheel = (await screen.findByText("Flywheel")).closest("tr")!;
    await user.click(
      within(flywheel).getByRole("button", { name: "Add to Workshop" }),
    );

    expect(onAddProject).toHaveBeenCalledWith(2, "Flywheel");
    const architectury = screen.getByText("Architectury").closest("tr")!;
    expect(within(architectury).queryAllByRole("button")).toHaveLength(0);
  });

  it("searches names and the mods that need them", async () => {
    renderTab(ROWS, "create");

    expect(await screen.findByText("Dependencies (2 of 3)")).toBeTruthy();
  });

  it("says when nothing is pulled in yet", async () => {
    renderTab([]);

    expect(
      await screen.findByText("No dependencies pulled in yet"),
    ).toBeTruthy();
  });

  it("shows why the dependencies could not be loaded", async () => {
    renderTab(fails("BAD_REQUEST", "Dependencies unavailable"));

    expect(await screen.findByText("Dependencies unavailable")).toBeTruthy();
  });
});
