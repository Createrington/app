import { Route, Routes } from "react-router";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { PlanDetail } from "@/features/admin/planning/plan-detail/plan-detail";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Planning = RouterOutput["admin"]["planning"];
type Detail = Planning["items"]["get"];

const ALEX = {
  discordId: "100000000000000002",
  minecraftUuid: null,
  minecraftUsername: "Alex",
};

const STEVE = {
  discordId: "100000000000000001",
  minecraftUuid: null,
  minecraftUsername: "Steve",
};

const SUBCATEGORIES: Planning["subcategories"]["list"] = {
  subcategories: [
    { id: 1, category: "modpack", name: "Economy", itemCount: 1 },
  ],
};

const ADMINS: Planning["admins"]["list"] = { admins: [ALEX, STEVE] };

const DETAIL: Detail = {
  item: {
    id: 5,
    title: "Shops sell nothing useful",
    body: "Prices are **too high**",
    categories: ["modpack"],
    subcategoryIds: [1],
    status: "open",
    revision: 2,
    sourceUrl: "https://discord.com/channels/1/2/3",
    createdAt: "2026-11-20T10:00:00.000Z",
    updatedAt: "2026-11-21T10:00:00.000Z",
    createdBy: ALEX,
    updatedBy: STEVE,
    assignees: [ALEX],
  },
  comments: [],
  revisions: [
    {
      id: 11,
      revision: 2,
      title: "Shops sell nothing useful",
      body: "Prices are **too high**",
      categories: ["modpack"],
      subcategoryIds: [1],
      status: "open",
      createdAt: "2026-11-21T10:00:00.000Z",
      editedBy: STEVE,
    },
  ],
};

function renderDetail(answers: Record<string, unknown>, id = "5") {
  return renderWith(
    <Routes>
      <Route path="/admin/planning/:id" element={<PlanDetail />} />
      <Route path="/admin/planning" element={<p>Planning board</p>} />
    </Routes>,
    {
      user: ADMIN,
      path: `/admin/planning/${id}`,
      answers: {
        "admin.planning.subcategories.list": SUBCATEGORIES,
        "admin.planning.admins.list": ADMINS,
        ...answers,
      },
    },
  );
}

describe("PlanDetail", () => {
  it("shows the plan with its filing, people and description", async () => {
    renderDetail({ "admin.planning.items.get": DETAIL });

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Shops sell nothing useful",
      }),
    ).toBeTruthy();
    expect(await screen.findByText("Economy")).toBeTruthy();
    expect(screen.getByText(/Added by/).textContent).toMatch(
      /Added by Alex .*, last edited by Steve/,
    );
    expect(screen.getAllByRole("strong").map((el) => el.textContent)).toContain(
      "too high",
    );
    expect(
      screen
        .getByRole("link", { name: "Captured from Discord" })
        .getAttribute("href"),
    ).toBe("https://discord.com/channels/1/2/3");
    expect(screen.getByText("Comments (0)")).toBeTruthy();
    expect(screen.getByText("History (1)")).toBeTruthy();
  });

  it("refuses an id that is not a number", () => {
    const { backend } = renderDetail({}, "abc");

    expect(screen.getByText("Invalid plan id.")).toBeTruthy();
    expect(backend.routes()).not.toContain("admin.planning.items.get");
  });

  it("says the plan is gone when the server cannot find it", async () => {
    const { user } = renderDetail({
      "admin.planning.items.get": fails("NOT_FOUND", "Planning item not found"),
    });

    expect(await screen.findByText("Plan not found.")).toBeTruthy();
    await user.click(screen.getByRole("link", { name: "Back" }));
    expect(await screen.findByText("Planning board")).toBeTruthy();
  });

  it("offers a retry for any other failure", async () => {
    renderDetail({
      "admin.planning.items.get": fails(
        "INTERNAL_SERVER_ERROR",
        "Database is down",
      ),
    });

    expect(await screen.findByText("Database is down")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("moves the plan to another status at its current revision", async () => {
    const { user, backend } = renderDetail({
      "admin.planning.items.get": DETAIL,
      "admin.planning.items.update": { id: 5, revision: 3 },
    });

    await user.click(await screen.findByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "Approved" }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.planning.items.update")).toEqual([
        { id: 5, revision: 2, status: "approved" },
      ]),
    );
  });

  it("replaces the assignees when one is added", async () => {
    const { user, backend } = renderDetail({
      "admin.planning.items.get": DETAIL,
      "admin.planning.items.assignees.set": undefined,
    });

    const assign = await screen.findByRole("button", { name: "Assign" });
    await waitFor(() => expect(assign).toHaveProperty("disabled", false));
    await user.click(assign);
    await user.click(await screen.findByRole("checkbox", { name: /Steve/ }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.planning.items.assignees.set")).toEqual([
        { id: 5, discordIds: [ALEX.discordId, STEVE.discordId] },
      ]),
    );
  });

  it("deletes the plan after confirming and returns to the board", async () => {
    const { user, backend } = renderDetail({
      "admin.planning.items.get": DETAIL,
      "admin.planning.items.delete": undefined,
    });

    await user.click(
      await screen.findByRole("button", { name: "Delete plan" }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(
      within(confirm).getByText(/with its comments and its whole history/),
    ).toBeTruthy();
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Planning board")).toBeTruthy();
    expect(screen.getByText("Plan deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.planning.items.delete")).toEqual([
      { id: 5 },
    ]);
  });

  it("opens the edit form filled with the plan", async () => {
    const { user } = renderDetail({ "admin.planning.items.get": DETAIL });

    await user.click(await screen.findByRole("button", { name: "Edit" }));

    expect(await screen.findByLabelText("Title")).toHaveProperty(
      "value",
      "Shops sell nothing useful",
    );
  });
});
