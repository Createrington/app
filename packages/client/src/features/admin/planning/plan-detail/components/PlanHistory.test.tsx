import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlanHistory } from "@/features/admin/planning/plan-detail/components/PlanHistory";
import type {
  PlanningRevision,
  PlanningSubcategory,
} from "@/features/admin/planning/types";
import { ADMIN, renderWith } from "@/test/render";

const ALEX = {
  discordId: "100000000000000002",
  minecraftUuid: null,
  minecraftUsername: "Alex",
};

const SUBCATEGORIES: PlanningSubcategory[] = [
  { id: 1, category: "modpack", name: "Economy", itemCount: 1 },
];

const FIRST: PlanningRevision = {
  id: 11,
  revision: 1,
  title: "Shops",
  body: null,
  categories: ["modpack"],
  subcategoryIds: [],
  status: "draft",
  createdAt: "2026-11-20T10:00:00.000Z",
  editedBy: ALEX,
};

const SECOND: PlanningRevision = {
  ...FIRST,
  id: 12,
  revision: 2,
  title: "Shops sell nothing useful",
  body: "Prices are **too high**",
  subcategoryIds: [1],
  status: "open",
  createdAt: "2026-11-21T10:00:00.000Z",
};

function renderHistory() {
  return renderWith(
    <PlanHistory
      itemId={5}
      currentRevision={2}
      revisions={[SECOND, FIRST]}
      subcategories={SUBCATEGORIES}
    />,
    {
      user: ADMIN,
      answers: {
        "admin.planning.items.restore": { id: 5, revision: 3 },
      },
    },
  );
}

describe("PlanHistory", () => {
  it("describes what each save changed, newest first", () => {
    renderHistory();

    expect(screen.getByText("Moved from Draft to Open")).toBeTruthy();
    expect(screen.getByText("Renamed the plan")).toBeTruthy();
    expect(screen.getByText("Filed under Economy")).toBeTruthy();
    expect(screen.getByText("Wrote the description")).toBeTruthy();
    expect(screen.getByText("Created the plan")).toBeTruthy();
  });

  it("shows an old version and restores it onto the current revision", async () => {
    const { user, backend } = renderHistory();

    const [, older] = screen.getAllByRole("button", {
      name: "Show this version",
    });
    await user.click(older);

    expect(screen.getByText("Shops")).toBeTruthy();
    expect(screen.getByText("No description.")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Restore this version" }),
    );

    expect(await screen.findByText("Version restored")).toBeTruthy();
    expect(backend.inputsOf("admin.planning.items.restore")).toEqual([
      { id: 5, revision: 2, revisionId: 11 },
    ]);
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "Show this version" }),
      ).toHaveLength(2),
    );
  });

  it("offers no restore for the version the plan is on", async () => {
    const { user } = renderHistory();

    const [current] = screen.getAllByRole("button", {
      name: "Show this version",
    });
    await user.click(current);

    expect(screen.getByText("too high").tagName).toBe("STRONG");
    expect(
      screen.getByRole("button", { name: "Hide this version" }),
    ).toHaveProperty("ariaExpanded", "true");
    expect(
      screen.queryByRole("button", { name: "Restore this version" }),
    ).toBeNull();
  });
});
