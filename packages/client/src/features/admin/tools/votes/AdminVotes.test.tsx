import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuthRole } from "@createrington/shared/auth";
import { AdminVotes } from "@/features/admin/tools/votes/AdminVotes";
import type { RouterOutput } from "@/lib/trpc";
import { fails, type Answer } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Stats = RouterOutput["admin"]["votes"]["stats"];

const STATS: Stats = {
  total: 1234,
  last30Days: 120,
  last24Hours: 6,
  voters: 80,
  unlinked: 3,
  pending: 9,
  pendingPlayers: 2,
  firstVotedAt: "2026-01-15T12:00:00.000Z",
  lastVotedAt: "2026-11-27T12:00:00.000Z",
};

const EMPTY_STATS: Stats = {
  total: 0,
  last30Days: 0,
  last24Hours: 0,
  voters: 0,
  unlinked: 0,
  pending: 0,
  pendingPlayers: 0,
  firstVotedAt: null,
  lastVotedAt: null,
};

const ACCOUNT: RouterOutput["user"]["account"]["me"] = {
  discordId: ADMIN.discordId,
  discordUsername: ADMIN.username,
  discordAvatar: null,
  minecraftUuid: ADMIN.minecraftUuid ?? "",
  minecraftUsername: ADMIN.minecraftUsername ?? "",
  role: AuthRole.ADMIN,
  isOwner: false,
  createdAt: "2026-01-01T00:00:00.000Z",
};

function renderPage(stats: Answer) {
  return renderWith(<AdminVotes />, {
    user: ADMIN,
    answers: {
      "admin.votes.stats": stats,
      "admin.votes.topVoters": [],
      "admin.votes.rewardCommands": { perVote: ["give"], afterPayout: [] },
      "admin.votes.list": {
        items: [],
        pagination: { page: 0, limit: 25, total: 0, totalPages: 0 },
      },
      "user.account.me": ACCOUNT,
    },
  });
}

describe("AdminVotes", () => {
  it("shows the vote totals with what is still waiting", async () => {
    renderPage(STATS);

    expect(await screen.findByText((1234).toLocaleString())).toBeTruthy();
    expect(screen.getByText("6 in the last 24 hours")).toBeTruthy();
    expect(
      screen.getByText("3 votes waiting for the name to register"),
    ).toBeTruthy();
    expect(
      screen.getByText("2 players waiting for their next join"),
    ).toBeTruthy();
    expect(screen.getByText(/^Last vote /)).toBeTruthy();
  });

  it("shows calm totals before the first vote", async () => {
    renderPage(EMPTY_STATS);

    expect(await screen.findByText("No vote yet")).toBeTruthy();
    expect(
      screen.getByText("No vote is waiting for a registration"),
    ).toBeTruthy();
    expect(screen.getByText("Every voter is paid")).toBeTruthy();
    expect(screen.queryByText(/^Last vote /)).toBeNull();
  });

  it("says when the totals cannot be loaded", async () => {
    renderPage(fails("INTERNAL_SERVER_ERROR", "boom"));

    expect(
      await screen.findByText("Failed to load the vote totals: boom"),
    ).toBeTruthy();
  });
});
