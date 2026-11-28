import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TopVotersCard } from "@/features/admin/tools/votes/components/TopVotersCard";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answer } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type TopVoters = RouterOutput["admin"]["votes"]["topVoters"];
type TopVotersInput = RouterInput["admin"]["votes"]["topVoters"];

const VOTERS: TopVoters = [
  {
    playerMinecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
    minecraftUsername: "Steve",
    votes: 42,
    lastVotedAt: "2026-11-27T10:00:00.000Z",
  },
  {
    playerMinecraftUuid: "ec561538-f3fd-461d-aff5-086b22154bce",
    minecraftUsername: "Alex",
    votes: 17,
    lastVotedAt: "2026-11-20T10:00:00.000Z",
  },
];

function renderCard(topVoters: Answer) {
  return renderWith(<TopVotersCard />, {
    user: ADMIN,
    answers: { "admin.votes.topVoters": topVoters },
  });
}

describe("TopVotersCard", () => {
  it("ranks the voters by their vote count", async () => {
    renderCard(VOTERS);

    expect(await screen.findByText("Steve")).toBeTruthy();
    expect(screen.getByText("42")).toBeTruthy();
    expect(screen.getByText("Alex")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
  });

  it("says when nobody has voted in the window", async () => {
    renderCard([]);

    expect(
      await screen.findByText("No registered player has voted in this window."),
    ).toBeTruthy();
  });

  it("offers a retry when the voters cannot be loaded", async () => {
    const answers: Answer[] = [fails("INTERNAL_SERVER_ERROR", "boom"), VOTERS];
    const { user } = renderCard(() => answers.shift());

    expect(
      await screen.findByText("Failed to load the top voters: boom"),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("Steve")).toBeTruthy();
  });

  it("asks for the last 30 days when that tab is picked", async () => {
    const { user, backend } = renderCard(VOTERS);
    await screen.findByText("Steve");

    await user.click(screen.getByRole("tab", { name: "Last 30 days" }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.votes.topVoters")).toEqual([
        { window: "all", limit: 10 },
        { window: "30d", limit: 10 },
      ] satisfies TopVotersInput[]),
    );
  });
});
