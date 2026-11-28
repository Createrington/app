import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { AdminPlanning } from "@/features/admin/planning/AdminPlanning";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Planning = RouterOutput["admin"]["planning"];
type ItemList = Planning["items"]["list"];
type ItemListInput = RouterInput["admin"]["planning"]["items"]["list"];

const ALEX = {
  discordId: ADMIN.discordId,
  minecraftUuid: null,
  minecraftUsername: "Alex",
};

const SUBCATEGORIES: Planning["subcategories"]["list"] = {
  subcategories: [
    { id: 1, category: "modpack", name: "Economy", itemCount: 1 },
    { id: 2, category: "website", name: "Leaderboards", itemCount: 0 },
  ],
};

const SHOPS: ItemList["items"][number] = {
  id: 5,
  title: "Shops sell nothing useful",
  body: "## Prices\n\nThey are **too high**",
  categories: ["modpack"],
  subcategoryIds: [1],
  status: "open",
  revision: 2,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-21T10:00:00.000Z",
  createdBy: ALEX,
  assignees: [ALEX],
  commentCount: 3,
};

const NO_COUNTS = { draft: 0, open: 0, approved: 0, denied: 0 };

function list(
  items: ItemList["items"],
  counts = { ...NO_COUNTS, open: items.length },
  totalPages = 1,
  page = 0,
): ItemList {
  return {
    items,
    pagination: {
      page,
      limit: 12,
      total: totalPages > 1 ? 20 : items.length,
      totalPages,
    },
    counts,
  };
}

function lastInput(inputs: unknown[]) {
  return inputs[inputs.length - 1] as ItemListInput;
}

function renderBoard(items: unknown) {
  return renderWith(<AdminPlanning />, {
    user: ADMIN,
    answers: {
      "admin.planning.items.list": items,
      "admin.planning.subcategories.list": SUBCATEGORIES,
    },
  });
}

describe("AdminPlanning", () => {
  it("shows each plan as a card linking to its page", async () => {
    const { backend } = renderBoard(list([SHOPS]));

    const card = await screen.findByRole("link", {
      name: /Shops sell nothing useful/,
    });
    expect(card.getAttribute("href")).toBe("/admin/planning/5");
    expect(card.textContent).toContain("Prices They are too high");
    expect(card.textContent).toContain("Economy");
    expect(screen.getByRole("tab", { name: /Open\s*1/ })).toBeTruthy();
    expect(backend.inputsOf("admin.planning.items.list")[0]).toEqual({
      page: 0,
      limit: 12,
      orderBy: "updatedAt",
      orderDirection: "desc",
    });
  });

  it("invites the first plan when there are none at all", async () => {
    renderBoard(list([], NO_COUNTS));

    expect(await screen.findByText("No plans yet")).toBeTruthy();
  });

  it("says nothing matches when filters hide every plan", async () => {
    const { user } = renderBoard((input: ItemListInput) =>
      input.search ? list([], { ...NO_COUNTS, open: 0 }) : list([SHOPS]),
    );
    await screen.findByRole("link", { name: /Shops sell nothing useful/ });

    await user.type(screen.getByPlaceholderText("Search plans..."), "zzz");

    expect(
      await screen.findByText("No plans match these filters"),
    ).toBeTruthy();
  });

  it("filters by status tab, search, category and the admin's own plans", async () => {
    const { user, backend } = renderBoard(list([SHOPS]));
    await screen.findByRole("link", { name: /Shops sell nothing useful/ });

    await user.click(screen.getByRole("tab", { name: /Open/ }));
    await user.type(screen.getByPlaceholderText("Search plans..."), " shop ");
    await user.click(screen.getByRole("combobox", { name: "Category" }));
    await user.click(await screen.findByRole("option", { name: "Modpack" }));
    await user.click(screen.getByRole("combobox", { name: "Subcategory" }));
    await user.click(await screen.findByRole("option", { name: "Economy" }));
    await user.click(screen.getByRole("combobox", { name: "Assignee" }));
    await user.click(
      await screen.findByRole("option", { name: "Assigned to me" }),
    );
    await user.click(screen.getByRole("combobox", { name: "Sort by" }));
    await user.click(
      await screen.findByRole("option", { name: "Title A to Z" }),
    );

    await waitFor(() =>
      expect(lastInput(backend.inputsOf("admin.planning.items.list"))).toEqual({
        page: 0,
        limit: 12,
        orderBy: "title",
        orderDirection: "asc",
        status: "open",
        category: "modpack",
        subcategoryId: 1,
        assignee: ADMIN.discordId,
        search: "shop",
      }),
    );
  });

  it("asks for unassigned plans", async () => {
    const { user, backend } = renderBoard(list([SHOPS]));
    await screen.findByRole("link", { name: /Shops sell nothing useful/ });

    await user.click(screen.getByRole("combobox", { name: "Assignee" }));
    await user.click(await screen.findByRole("option", { name: "Unassigned" }));

    await waitFor(() =>
      expect(
        lastInput(backend.inputsOf("admin.planning.items.list")).assignee,
      ).toBe("unassigned"),
    );
  });

  it("goes back to the first page when a filter changes", async () => {
    const { user, backend } = renderBoard((input: ItemListInput) =>
      list([SHOPS], { ...NO_COUNTS, open: 20 }, 2, input.page),
    );
    await screen.findByRole("link", { name: /Shops sell nothing useful/ });

    await user.click(screen.getByRole("link", { name: "Go to next page" }));
    await waitFor(() =>
      expect(
        lastInput(backend.inputsOf("admin.planning.items.list")).page,
      ).toBe(1),
    );
    await user.click(screen.getByRole("tab", { name: /Draft/ }));

    await waitFor(() =>
      expect(lastInput(backend.inputsOf("admin.planning.items.list"))).toEqual(
        expect.objectContaining({ page: 0, status: "draft" }),
      ),
    );
  });

  it("offers a retry when the plans cannot be loaded", async () => {
    renderBoard(fails("INTERNAL_SERVER_ERROR", "Planning is down"));

    expect(await screen.findByText("Planning is down")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
  });

  it("opens the subcategory manager", async () => {
    const { user } = renderBoard(list([SHOPS]));

    await user.click(screen.getByRole("button", { name: "Subcategories" }));

    expect(
      await screen.findByRole("textbox", { name: "New subcategory name" }),
    ).toBeTruthy();
  });
});
