import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { VotesListCard } from "@/features/admin/tools/votes/components/votes-list-card";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answer } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Votes = RouterOutput["admin"]["votes"]["list"];
type Vote = Votes["items"][number];
type ListInput = RouterInput["admin"]["votes"]["list"];

const PAID: Vote = {
  id: 1,
  playerMinecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  username: "Steve",
  serviceName: "minecraft-mp.com",
  votedAt: "2026-11-20T10:00:00.000Z",
  receivedAt: "2026-11-20T10:00:01.000Z",
  rewardedAt: "2026-11-20T12:00:00.000Z",
  rewardError: null,
};

const PENDING: Vote = {
  ...PAID,
  id: 2,
  serviceName: "planetminecraft.com",
  rewardedAt: null,
  rewardError: "No player was found",
};

const UNLINKED: Vote = {
  ...PAID,
  id: 3,
  playerMinecraftUuid: null,
  username: "Herobrine",
  rewardedAt: null,
};

function pageOf(items: Vote[]): Votes {
  return {
    items,
    pagination: { page: 0, limit: 25, total: items.length, totalPages: 1 },
  };
}

function renderList(list: Answer) {
  return renderWith(<VotesListCard />, {
    user: ADMIN,
    answers: { "admin.votes.list": list },
  });
}

describe("VotesListCard", () => {
  it("lists votes with their reward state", async () => {
    renderList(pageOf([PAID, PENDING, UNLINKED]));

    expect(await screen.findByText("Herobrine")).toBeTruthy();
    expect(screen.getByText("Vote history (3)")).toBeTruthy();
    expect(screen.getByText("planetminecraft.com")).toBeTruthy();
    expect(screen.getAllByText("Paid").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Pending").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Unregistered").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Reward error")).toBeTruthy();
  });

  it("says when no vote matches", async () => {
    renderList(pageOf([]));

    expect(
      await screen.findByText("No vote matches the filters."),
    ).toBeTruthy();
  });

  it("says when the votes cannot be loaded", async () => {
    renderList(fails("INTERNAL_SERVER_ERROR", "boom"));

    expect(
      await screen.findByText("Failed to load the votes: boom"),
    ).toBeTruthy();
  });

  it("searches by name and filters by reward state", async () => {
    const { user, backend } = renderList(pageOf([PAID]));
    await screen.findByText("Vote history (1)");

    await user.type(
      screen.getByPlaceholderText("Search by Minecraft name..."),
      " Ste ",
    );
    await waitFor(() =>
      expect(backend.inputsOf("admin.votes.list")).toContainEqual({
        search: "Ste",
        status: "all",
        page: 0,
        limit: 25,
      } satisfies ListInput),
    );
    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Pending" }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.votes.list")).toContainEqual({
        search: "Ste",
        status: "pending",
        page: 0,
        limit: 25,
      } satisfies ListInput),
    );
  });
});
