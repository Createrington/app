import { screen, waitFor, within } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { Compare } from "@/features/leaderboards/compare/Compare";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { renderWith } from "@/test/render";

type Compared = RouterOutput["public"]["leaderboards"]["compare"];
type ComparedPlayer = Compared[number];
type ContenderInput = RouterInput["public"]["leaderboards"]["contender"];
type CompareInput = RouterInput["public"]["leaderboards"]["compare"];
type BoardPage = RouterOutput["public"]["leaderboards"]["list"];

const STEVE: ComparedPlayer = {
  minecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  minecraftUsername: "Steve",
  ranks: { playtime: 1, balance: 3, records: null },
  playtimeSeconds: 3600 * 500,
  balance: 50_000,
  records: 12,
  sessions: 300,
  streak: 1,
  memberSince: "2025-06-01T12:00:00.000Z",
};

const ALEX: ComparedPlayer = {
  minecraftUuid: "ec561538-f3fd-461d-aff5-086b22154bce",
  minecraftUsername: "Alex",
  ranks: { playtime: 2, balance: 1, records: 4 },
  playtimeSeconds: 3600 * 200,
  balance: 10_000,
  records: 3,
  sessions: 120,
  streak: 9,
  memberSince: "2024-01-01T12:00:00.000Z",
};

const NO_STATS = {
  items: [],
  pagination: { page: 0, limit: 10, total: 0, totalPages: 0 },
};

const NO_PLAYERS: BoardPage = {
  items: [],
  pagination: { page: 0, limit: 7, total: 0, totalPages: 0 },
  contestedKeys: 0,
  topValue: 0,
  focus: null,
};

function contender(player: ComparedPlayer) {
  return {
    minecraftUuid: player.minecraftUuid,
    minecraftUsername: player.minecraftUsername,
    ranks: player.ranks,
  };
}

function byName(input: ContenderInput) {
  const player = [STEVE, ALEX].find(
    (entry) =>
      entry.minecraftUsername.toLowerCase() === input.username.toLowerCase(),
  );
  return player ? contender(player) : fails("NOT_FOUND", "Player not found");
}

function Page() {
  const location = useLocation();
  return (
    <>
      <Compare />
      <p data-testid="search">{location.search}</p>
    </>
  );
}

function renderCompare(path: string, answers: Answers = {}) {
  return renderWith(<Page />, {
    path: `/leaderboards/compare${path}`,
    answers: {
      "public.leaderboards.compare": (input: CompareInput) =>
        input.first === "Alex" ? [ALEX, STEVE] : [STEVE, ALEX],
      "public.leaderboards.contender": byName,
      "public.leaderboards.headToHead": NO_STATS,
      "public.leaderboards.list": NO_PLAYERS,
      ...answers,
    },
  });
}

function search() {
  return screen.getByTestId("search").textContent;
}

describe("Compare", () => {
  it("asks to pick two players on an empty stage", () => {
    renderCompare("");

    expect(
      screen.getByText("Pick two players above to see how they stack up."),
    ).toBeTruthy();
    expect(screen.getAllByText("Pick a challenger")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Swap sides" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("button", { name: "Reroll poses" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("puts both players on stage and scores the headline stats", async () => {
    const { backend } = renderCompare("?a=Steve&b=Alex");

    expect(await screen.findByText("Steve leads 4 to 2")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Steve" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Alex" })).toBeTruthy();
    expect(screen.getByText("500h")).toBeTruthy();
    expect(screen.getByText("200h")).toBeTruthy();
    expect(screen.getByText("$50,000")).toBeTruthy();
    expect(screen.getByText("9 days")).toBeTruthy();
    expect(screen.getByText("Jan 2024")).toBeTruthy();
    expect(backend.inputsOf("public.leaderboards.compare")[0]).toEqual({
      first: "Steve",
      second: "Alex",
    });
    expect(backend.routes()).not.toContain("public.leaderboards.contender");
  });

  it("shows each player's board ranks under their name", async () => {
    renderCompare("?a=Steve&b=Alex");

    await screen.findByText("Steve leads 4 to 2");
    expect(screen.getByText("#1 Playtime")).toBeTruthy();
    expect(screen.getByText("#3 Wealth")).toBeTruthy();
    expect(screen.getByText("#4 Records")).toBeTruthy();
  });

  it("loads every stat for the two players", async () => {
    const { backend } = renderCompare("?a=Steve&b=Alex");

    expect(
      await screen.findByText("Neither player has any stats yet."),
    ).toBeTruthy();
    expect(backend.inputsOf("public.leaderboards.headToHead")[0]).toMatchObject(
      {
        first: STEVE.minecraftUuid,
        second: ALEX.minecraftUuid,
      },
    );
  });

  it("calls an even matchup dead even", async () => {
    renderCompare("?a=Steve&b=Alex", {
      "public.leaderboards.compare": [STEVE, { ...STEVE, ...contender(ALEX) }],
    });

    expect(await screen.findByText("Dead even, 0 to 0")).toBeTruthy();
  });

  it("swaps the sides", async () => {
    const { user, backend } = renderCompare("?a=Steve&b=Alex");
    await screen.findByText("Steve leads 4 to 2");

    await user.click(screen.getByRole("button", { name: "Swap sides" }));

    expect(search()).toBe("?a=Alex&b=Steve");
    await waitFor(() =>
      expect(
        backend.inputsOf("public.leaderboards.compare").slice(-1)[0],
      ).toEqual({
        first: "Alex",
        second: "Steve",
      }),
    );
    expect(await screen.findByText("Steve leads 4 to 2")).toBeTruthy();
  });

  it("cools the reroll button down after a reroll", async () => {
    const { user } = renderCompare("?a=Steve&b=Alex");
    await screen.findByText("Steve leads 4 to 2");
    const reroll = screen.getByRole("button", { name: "Reroll poses" });

    await user.click(reroll);

    expect(reroll).toHaveProperty("disabled", true);
    await waitFor(() => expect(reroll).toHaveProperty("disabled", false), {
      timeout: 4000,
    });
  });

  it("copies a link to the matchup", async () => {
    const { user } = renderCompare("?a=Steve&b=Alex");
    await screen.findByText("Steve leads 4 to 2");

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(await navigator.clipboard.readText()).toBe(window.location.href);
  });

  it("puts a lone player on stage and opens the picker for a rival", async () => {
    const { backend } = renderCompare("?a=Steve");

    expect(await screen.findByRole("img", { name: "Steve" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Change Steve" })).toBeTruthy();
    expect(await screen.findByPlaceholderText("Search players")).toBeTruthy();
    expect(backend.inputsOf("public.leaderboards.contender")[0]).toEqual({
      username: "Steve",
    });
    expect(backend.routes()).not.toContain("public.leaderboards.compare");
    expect(
      screen.getByText("Pick two players above to see how they stack up."),
    ).toBeTruthy();
  });

  it("picks the rival from the picker", async () => {
    const { user } = renderCompare("?a=Steve", {
      "public.leaderboards.list": {
        ...NO_PLAYERS,
        items: [
          {
            rank: 2,
            minecraftUuid: ALEX.minecraftUuid,
            minecraftUsername: "Alex",
            value: 1,
          },
        ],
      },
    });

    await user.click(await screen.findByRole("option", { name: /Alex/ }));

    expect(search()).toBe("?a=Steve&b=Alex");
    expect(await screen.findByText("Steve leads 4 to 2")).toBeTruthy();
  });

  it("refuses the same player on both sides", async () => {
    const { backend } = renderCompare("?a=Steve&b=steve");

    expect(
      await screen.findByText(
        "That's the same player twice. Pick a challenger above.",
      ),
    ).toBeTruthy();
    expect(await screen.findByRole("img", { name: "Steve" })).toBeTruthy();
    expect(backend.inputsOf("public.leaderboards.contender")).toEqual([
      { username: "Steve" },
    ]);
  });

  it("names the player who could not be found", async () => {
    renderCompare("?a=Steve&b=Herobrine", {
      "public.leaderboards.compare": fails(
        "NOT_FOUND",
        "Player Herobrine not found",
      ),
    });

    expect(
      await screen.findByText(
        "Couldn't find Herobrine. Pick someone else above.",
      ),
    ).toBeTruthy();
    expect(await screen.findByRole("img", { name: "Steve" })).toBeTruthy();
  });

  it("names both players when neither can be found", async () => {
    renderCompare("?a=Nobody&b=Ghost", {
      "public.leaderboards.compare": fails("NOT_FOUND"),
    });

    expect(
      await screen.findByText(
        "Couldn't find Nobody or Ghost. Pick someone else above.",
      ),
    ).toBeTruthy();
  });

  it("retries a matchup that failed to load", async () => {
    let calls = 0;
    const { user } = renderCompare("?a=Steve&b=Alex", {
      "public.leaderboards.compare": () => {
        calls += 1;
        if (calls === 1) throw new Error("down");
        return [STEVE, ALEX];
      },
    });

    expect(await screen.findByText("Couldn't load this matchup.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Steve leads 4 to 2")).toBeTruthy();
  });

  it("retries a lone player that failed to load", async () => {
    let calls = 0;
    const { user } = renderCompare("?b=Alex", {
      "public.leaderboards.contender": () => {
        calls += 1;
        if (calls === 1) throw new Error("down");
        return contender(ALEX);
      },
    });

    expect(await screen.findByText("Couldn't load this player.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("img", { name: "Alex" })).toBeTruthy();
  });

  it("links back to the leaderboards", () => {
    renderCompare("");

    expect(
      within(screen.getByRole("banner"))
        .getByRole("link", {
          name: "Leaderboards",
        })
        .getAttribute("href"),
    ).toBe("/leaderboards");
  });
});
