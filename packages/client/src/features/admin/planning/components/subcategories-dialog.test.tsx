import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SubcategoriesDialog } from "@/features/admin/planning/components/subcategories-dialog";
import type { PlanningSubcategory } from "@/features/admin/planning/types";
import { ADMIN, renderWith } from "@/test/render";

const SUBCATEGORIES: PlanningSubcategory[] = [
  { id: 1, category: "modpack", name: "Economy", itemCount: 2 },
  { id: 2, category: "modpack", name: "Quests", itemCount: 1 },
  { id: 3, category: "website", name: "Leaderboards", itemCount: 0 },
];

function renderDialog(answers: Record<string, unknown> = {}) {
  return renderWith(
    <SubcategoriesDialog
      open
      onClose={vi.fn()}
      defaultCategory="modpack"
      subcategories={SUBCATEGORIES}
    />,
    { user: ADMIN, answers },
  );
}

describe("SubcategoriesDialog", () => {
  it("lists the subcategories of one category at a time", async () => {
    const { user } = renderDialog();

    expect(screen.getByText("Economy")).toBeTruthy();
    expect(screen.getByText("2 plans")).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "Website" }));
    expect(screen.getByText("Leaderboards")).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "Discord" }));
    expect(screen.getByText("No subcategories yet.")).toBeTruthy();
  });

  it("adds a subcategory to the open category and clears the name", async () => {
    const { user, backend } = renderDialog({
      "admin.planning.subcategories.create": { id: 9 },
    });

    await user.click(screen.getByRole("tab", { name: "Website" }));
    const name = screen.getByRole("textbox", { name: "New subcategory name" });
    expect(name.getAttribute("placeholder")).toBe("New Website subcategory");
    await user.type(name, "Gallery{Enter}");

    await waitFor(() => expect(name).toHaveProperty("value", ""));
    expect(backend.inputsOf("admin.planning.subcategories.create")).toEqual([
      { category: "website", name: "Gallery" },
    ]);
  });

  it("renames a subcategory in place", async () => {
    const { user, backend } = renderDialog({
      "admin.planning.subcategories.update": undefined,
    });

    await user.click(screen.getByRole("button", { name: "Rename Economy" }));
    const field = screen.getByRole("textbox", { name: "Subcategory name" });
    await user.clear(field);
    await user.type(field, "Money");
    await user.click(screen.getByRole("button", { name: "Save name" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("textbox", { name: "Subcategory name" }),
      ).toBeNull(),
    );
    expect(backend.inputsOf("admin.planning.subcategories.update")).toEqual([
      { id: 1, name: "Money" },
    ]);
  });

  it("cancels a rename without saving", async () => {
    const { user, backend } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Rename Economy" }));
    await user.click(screen.getByRole("button", { name: "Cancel rename" }));

    expect(screen.getByRole("button", { name: "Rename Economy" })).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });

  it("deletes a subcategory after saying how many plans lose it", async () => {
    const { user, backend } = renderDialog({
      "admin.planning.subcategories.delete": undefined,
    });

    await user.click(screen.getByRole("button", { name: "Delete Economy" }));
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(/2 plans will lose this subcategory/),
    ).toBeTruthy();
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Subcategory deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.planning.subcategories.delete")).toEqual([
      { id: 1 },
    ]);
  });
});
