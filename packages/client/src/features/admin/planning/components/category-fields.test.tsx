import { useState } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PlanningCategory } from "@createrington/shared/planning";
import { CategoryFields } from "@/features/admin/planning/components/category-fields";
import type { PlanningSubcategory } from "@/features/admin/planning/types";
import { ADMIN, renderWith } from "@/test/render";

const SUBCATEGORIES: PlanningSubcategory[] = [
  { id: 1, category: "modpack", name: "Economy", itemCount: 2 },
  { id: 2, category: "modpack", name: "Quests", itemCount: 0 },
  { id: 3, category: "website", name: "Leaderboards", itemCount: 1 },
];

type Filing = { categories: PlanningCategory[]; subcategoryIds: number[] };

function Fields({
  initial,
  onChange = vi.fn(),
}: {
  initial: Filing;
  onChange?: (next: Filing) => void;
}) {
  const [filing, setFiling] = useState(initial);
  return (
    <CategoryFields
      idPrefix="test"
      categories={filing.categories}
      subcategoryIds={filing.subcategoryIds}
      subcategories={SUBCATEGORIES}
      onChange={(next) => {
        onChange(next);
        setFiling(next);
      }}
    />
  );
}

describe("CategoryFields", () => {
  it("offers the subcategories of the chosen categories only", () => {
    renderWith(
      <Fields initial={{ categories: ["modpack"], subcategoryIds: [] }} />,
      { user: ADMIN },
    );

    expect(screen.getByRole("checkbox", { name: "Economy" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Quests" })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Leaderboards" })).toBeNull();
  });

  it("keeps the categories in their fixed order when one is added", async () => {
    const onChange = vi.fn();
    const { user } = renderWith(
      <Fields
        initial={{ categories: ["discord"], subcategoryIds: [] }}
        onChange={onChange}
      />,
      { user: ADMIN },
    );

    await user.click(screen.getByRole("checkbox", { name: "Modpack" }));

    expect(onChange).toHaveBeenCalledWith({
      categories: ["modpack", "discord"],
      subcategoryIds: [],
    });
  });

  it("drops the subcategories of a category that is unticked", async () => {
    const onChange = vi.fn();
    const { user } = renderWith(
      <Fields
        initial={{ categories: ["modpack", "website"], subcategoryIds: [1, 3] }}
        onChange={onChange}
      />,
      { user: ADMIN },
    );

    await user.click(screen.getByRole("checkbox", { name: "Modpack" }));

    expect(onChange).toHaveBeenCalledWith({
      categories: ["website"],
      subcategoryIds: [3],
    });
  });

  it("will not untick the last category", () => {
    renderWith(
      <Fields initial={{ categories: ["modpack"], subcategoryIds: [] }} />,
      { user: ADMIN },
    );

    expect(screen.getByRole("checkbox", { name: "Modpack" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("files and unfiles a subcategory", async () => {
    const onChange = vi.fn();
    const { user } = renderWith(
      <Fields
        initial={{ categories: ["modpack"], subcategoryIds: [1] }}
        onChange={onChange}
      />,
      { user: ADMIN },
    );

    await user.click(screen.getByRole("checkbox", { name: "Quests" }));
    await user.click(screen.getByRole("checkbox", { name: "Economy" }));

    expect(onChange).toHaveBeenNthCalledWith(1, {
      categories: ["modpack"],
      subcategoryIds: [1, 2],
    });
    expect(onChange).toHaveBeenNthCalledWith(2, {
      categories: ["modpack"],
      subcategoryIds: [2],
    });
  });

  it("says so when the chosen categories have no subcategories", () => {
    renderWith(
      <Fields initial={{ categories: ["server"], subcategoryIds: [] }} />,
      { user: ADMIN },
    );

    expect(
      screen.getByText("The chosen categories have no subcategories."),
    ).toBeTruthy();
  });
});
