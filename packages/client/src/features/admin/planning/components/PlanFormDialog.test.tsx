import { Route, Routes } from "react-router";
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { PlanFormDialog } from "@/features/admin/planning/components/PlanFormDialog";
import type { PlanningItemDetail } from "@/features/admin/planning/types";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Planning = RouterOutput["admin"]["planning"];

const ALEX = {
  discordId: "100000000000000002",
  minecraftUuid: null,
  minecraftUsername: "Alex",
};

const SUBCATEGORIES: Planning["subcategories"]["list"] = {
  subcategories: [
    { id: 1, category: "modpack", name: "Economy", itemCount: 2 },
    { id: 3, category: "website", name: "Leaderboards", itemCount: 0 },
  ],
};

const ADMINS: Planning["admins"]["list"] = { admins: [ALEX] };

const ITEM: PlanningItemDetail = {
  id: 5,
  title: "Shops sell nothing useful",
  body: "Prices are too high",
  categories: ["modpack"],
  subcategoryIds: [1],
  status: "open",
  revision: 4,
  sourceUrl: null,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-21T10:00:00.000Z",
  createdBy: ALEX,
  updatedBy: ALEX,
  assignees: [],
};

function Pages({ item }: { item?: PlanningItemDetail }) {
  return (
    <Routes>
      <Route
        path="/admin/planning"
        element={<PlanFormDialog open onClose={vi.fn()} item={item} />}
      />
      <Route path="/admin/planning/:id" element={<p>Plan page</p>} />
    </Routes>
  );
}

describe("PlanFormDialog", () => {
  it("creates a draft from the form and opens it", async () => {
    const { user, backend } = renderWith(<Pages />, {
      user: ADMIN,
      path: "/admin/planning",
      answers: {
        "admin.planning.subcategories.list": SUBCATEGORIES,
        "admin.planning.admins.list": ADMINS,
        "admin.planning.items.create": { id: 42 },
      },
    });

    const create = screen.getByRole("button", { name: "Create Draft" });
    expect(create).toHaveProperty("disabled", true);
    await user.type(screen.getByLabelText("Title"), "Better shops");
    await user.type(screen.getByLabelText("Description"), "Cheaper iron");
    await user.click(await screen.findByRole("checkbox", { name: "Economy" }));
    await user.click(create);

    expect(await screen.findByText("Plan page")).toBeTruthy();
    expect(screen.getByText("Plan saved as a draft")).toBeTruthy();
    expect(backend.inputsOf("admin.planning.items.create")).toEqual([
      {
        title: "Better shops",
        body: "Cheaper iron",
        categories: ["modpack"],
        subcategoryIds: [1],
        assigneeIds: [],
      },
    ]);
  });

  it("files a new plan under the category the list is filtered to", async () => {
    renderWith(
      <PlanFormDialog open onClose={vi.fn()} defaultCategory="website" />,
      {
        user: ADMIN,
        answers: {
          "admin.planning.subcategories.list": SUBCATEGORIES,
          "admin.planning.admins.list": ADMINS,
        },
      },
    );

    expect(
      screen
        .getByRole("checkbox", { name: "Website" })
        .getAttribute("data-state"),
    ).toBe("checked");
    expect(
      await screen.findByRole("checkbox", { name: "Leaderboards" }),
    ).toBeTruthy();
  });

  it("saves an edit with the revision it was opened at", async () => {
    const onClose = vi.fn();
    const { user, backend } = renderWith(
      <PlanFormDialog open onClose={onClose} item={ITEM} />,
      {
        user: ADMIN,
        answers: {
          "admin.planning.subcategories.list": SUBCATEGORIES,
          "admin.planning.items.update": { id: 5, revision: 5 },
        },
      },
    );

    expect(screen.getByLabelText("Title")).toHaveProperty(
      "value",
      "Shops sell nothing useful",
    );
    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "Approved" }));
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByText("Plan saved")).toBeTruthy();
    expect(backend.inputsOf("admin.planning.items.update")).toEqual([
      {
        id: 5,
        revision: 4,
        title: "Shops sell nothing useful",
        body: "Prices are too high",
        categories: ["modpack"],
        subcategoryIds: [1],
        status: "approved",
      },
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it("stays open when someone else saved the plan first", async () => {
    const onClose = vi.fn();
    const { user } = renderWith(
      <PlanFormDialog open onClose={onClose} item={ITEM} />,
      {
        user: ADMIN,
        answers: {
          "admin.planning.subcategories.list": SUBCATEGORIES,
          "admin.planning.items.update": fails(
            "CONFLICT",
            "Someone else edited this plan",
          ),
        },
      },
    );

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByText("Someone else edited this plan"),
    ).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("starts a fresh draft each time it opens", async () => {
    const props = { onClose: vi.fn() };
    const { user, rerender } = renderWith(<PlanFormDialog open {...props} />, {
      user: ADMIN,
      answers: {
        "admin.planning.subcategories.list": SUBCATEGORIES,
        "admin.planning.admins.list": ADMINS,
      },
    });
    await user.type(screen.getByLabelText("Title"), "Half an idea");

    rerender(<PlanFormDialog open={false} {...props} />);
    rerender(<PlanFormDialog open {...props} />);

    await waitFor(() =>
      expect(screen.getByLabelText("Title")).toHaveProperty("value", ""),
    );
  });
});
