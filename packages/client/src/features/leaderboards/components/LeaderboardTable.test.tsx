import { Suspense } from "react";
import { screen, waitFor, within } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { LeaderboardTable } from "@/features/leaderboards/components/LeaderboardTable";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { PLAYER, renderWith, type RenderOptions } from "@/test/render";

type Hero = RouterOutput["public"]["leaderboards"]["hero"];
type BoardPage = RouterOutput["public"]["leaderboards"]["list"];
type BoardInput = RouterInput["public"]["leaderboards"]["list"];
type StatInput = RouterInput["public"]["leaderboards"]["stat"];
type BoardRow = BoardPage["items"][number];

const HELD_SINCE = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();

const HERO: Hero = [
  {
    roleKey: "the_sleepless",
    label: "The Sleepless",
    metric: "playtime",
    pose: "idle",
    holder: {
      minecraftUuid: "11111111-1111-4111-8111-111111111111",
      minecraftUsername: "Nightowl",
      value: 3600 * 900,
      heldSince: HELD_SINCE,
      imageUrl: null,
      outlineImageUrl: null,
    },
  },
  {
    roleKey: "the_unrivaled",
    label: "The Unrivaled",
    metric: "records",
    pose: "idle",
    holder: null,
  },
  {
    roleKey: "capitalist",
    label: "Capitalist",
    metric: "balance",
    pose: "idle",
    holder: {
      minecraftUuid: "22222222-2222-4222-8222-222222222222",
      minecraftUsername: "Moneybags",
      value: 2_500_000,
      heldSince: HELD_SINCE,
      imageUrl: null,
      outlineImageUrl: null,
    },
  },
];

function row(rank: number, minecraftUsername: string, value: number): BoardRow {
  return {
    rank,
    minecraftUuid: `00000000-0000-4000-8000-${String(rank).padStart(12, "0")}`,
    minecraftUsername,
    value,
  };
}

function page(items: BoardRow[], extra: Partial<BoardPage> = {}): BoardPage {
  return {
    items,
    pagination: { page: 0, limit: 25, total: items.length, totalPages: 1 },
    contestedKeys: 0,
    topValue: items[0]?.value ?? 0,
    focus: null,
    ...extra,
  };
}

const RECORDS = page([row(1, "Alex", 40), row(2, "Notch", 12)], {
  contestedKeys: 1234,
});

function Board() {
  const location = useLocation();
  return (
    <Suspense fallback={<p>Loading board</p>}>
      <LeaderboardTable />
      <p data-testid="search">{location.search}</p>
    </Suspense>
  );
}

function renderBoard(options: RenderOptions = {}) {
  return renderWith(<Board />, {
    path: "/leaderboards",
    ...options,
    answers: {
      "public.leaderboards.hero": HERO,
      "public.leaderboards.list": RECORDS,
      ...options.answers,
    },
  });
}

function rowOf(name: string) {
  return screen.getByText(name).closest("li")!;
}

describe("LeaderboardTable", () => {
  it("ranks every player on the records board by default", async () => {
    const { backend } = renderBoard();

    expect(await screen.findByText("Alex")).toBeTruthy();
    expect(within(rowOf("Alex")).getByText("40 records")).toBeTruthy();
    expect(within(rowOf("Notch")).getByText("12 records")).toBeTruthy();
    expect(
      screen.getByText(
        "Who holds the most #1 placements across 1,234 contested stats. Open a player to see which.",
      ),
    ).toBeTruthy();
    expect(backend.inputsOf("public.leaderboards.list")[0]).toEqual({
      board: "records",
      page: 0,
      limit: 25,
    });
  });

  it("shows each title holder on its board tab", async () => {
    renderBoard();

    const playtime = await screen.findByRole("tab", { name: /Playtime/ });
    expect(within(playtime).getByText("Nightowl")).toBeTruthy();
    expect(within(playtime).getByText("900 hours")).toBeTruthy();
    expect(within(playtime).getByText("held for 3 days")).toBeTruthy();
    const records = screen.getByRole("tab", { name: /Records/ });
    expect(within(records).getByText("Nobody yet")).toBeTruthy();
    expect(within(records).getByText("Unclaimed")).toBeTruthy();
    expect(records.getAttribute("aria-selected")).toBe("true");
    expect(
      within(screen.getByRole("tab", { name: /Wealth/ })).getByText("$2.5M"),
    ).toBeTruthy();
  });

  it("switches board and keeps it in the address", async () => {
    const { user, backend } = renderBoard({
      answers: {
        "public.leaderboards.list": (input: BoardInput) =>
          input.board === "balance"
            ? page([row(1, "Moneybags", 2_500_000)])
            : RECORDS,
      },
    });
    await screen.findByText("Alex");

    await user.click(screen.getByRole("tab", { name: /Wealth/ }));

    expect(await screen.findByText("$2,500,000")).toBeTruthy();
    expect(screen.getByTestId("search").textContent).toBe("?board=balance");
    expect(screen.getByText("Highest in-game balance right now")).toBeTruthy();
    expect(
      backend.inputsOf("public.leaderboards.list").slice(-1)[0],
    ).toMatchObject({
      board: "balance",
    });
  });

  it("asks the server to locate the signed in player and marks their row", async () => {
    const me = { ...row(2, "Steve", 12), minecraftUuid: PLAYER.minecraftUuid };
    const { backend } = renderBoard({
      user: PLAYER,
      answers: {
        "public.leaderboards.list": page([row(1, "Alex", 40), me], {
          focus: { row: me, ahead: { rank: 1, value: 40 }, behind: null },
        }),
      },
    });

    expect(await screen.findByText("Steve")).toBeTruthy();
    expect(within(rowOf("Steve")).getByText("You")).toBeTruthy();
    expect(
      within(rowOf("Steve")).getByText("28 records behind #1"),
    ).toBeTruthy();
    expect(backend.inputsOf("public.leaderboards.list")[0]).toMatchObject({
      focus: PLAYER.minecraftUuid,
    });
  });

  it("pins the signed in player below the page when they are not on it", async () => {
    const me = { ...row(40, "Steve", 3), minecraftUuid: PLAYER.minecraftUuid };
    renderBoard({
      user: PLAYER,
      answers: {
        "public.leaderboards.list": page([row(1, "Alex", 40)], {
          focus: {
            row: me,
            ahead: { rank: 39, value: 4 },
            behind: { rank: 41, value: 1 },
          },
        }),
      },
    });

    expect(await screen.findByText("Steve")).toBeTruthy();
    expect(within(rowOf("Steve")).getByText("You")).toBeTruthy();
    expect(
      within(rowOf("Steve")).getByText("1 record behind #39"),
    ).toBeTruthy();
    expect(within(rowOf("Steve")).queryByRole("button")).toBeNull();
  });

  it("tells the leader how far ahead they are", async () => {
    const me = {
      ...row(1, "Steve", 3600 * 10),
      minecraftUuid: PLAYER.minecraftUuid,
    };
    renderBoard({
      user: PLAYER,
      path: "/leaderboards?board=playtime",
      answers: {
        "public.leaderboards.list": page([me], {
          focus: {
            row: me,
            ahead: null,
            behind: { rank: 2, value: 3600 * 10 - 600 },
          },
        }),
      },
    });

    expect(await screen.findByText("Leads #2 by 10 min")).toBeTruthy();
  });

  it("searches players and keeps the search in the address", async () => {
    const { user, backend } = renderBoard({
      answers: {
        "public.leaderboards.list": (input: BoardInput) =>
          input.search ? page([row(2, "Notch", 12)]) : RECORDS,
      },
    });
    await screen.findByText("Alex");

    await user.type(
      screen.getByRole("textbox", { name: "Search players" }),
      "not",
    );

    await waitFor(() => expect(screen.queryByText("Alex")).toBeNull());
    expect(screen.getByText("Notch")).toBeTruthy();
    expect(screen.getByTestId("search").textContent).toBe("?q=not");
    expect(
      backend.inputsOf("public.leaderboards.list").slice(-1)[0],
    ).toMatchObject({
      search: "not",
      page: 0,
    });
  });

  it("starts from the search in the address", async () => {
    const { backend } = renderBoard({ path: "/leaderboards?q=alex" });

    await screen.findByText("Alex");
    expect(backend.inputsOf("public.leaderboards.list")[0]).toMatchObject({
      search: "alex",
    });
    expect(
      screen.getByRole<HTMLInputElement>("textbox", {
        name: "Search players",
      }).value,
    ).toBe("alex");
  });

  it("says when no player matches the search", async () => {
    renderBoard({
      path: "/leaderboards?q=zzz",
      answers: { "public.leaderboards.list": page([]) },
    });

    expect(await screen.findByText('No player matching "zzz".')).toBeTruthy();
  });

  it("says when the board is empty", async () => {
    renderBoard({ answers: { "public.leaderboards.list": page([]) } });

    expect(await screen.findByText("Nothing on the board yet.")).toBeTruthy();
  });

  it("offers a retry when the board fails to load", async () => {
    let calls = 0;
    const { user } = renderBoard({
      answers: {
        "public.leaderboards.list": () => {
          calls += 1;
          if (calls === 1) throw new Error("down");
          return RECORDS;
        },
      },
    });

    expect(
      await screen.findByText("Couldn't load the leaderboard."),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("Alex")).toBeTruthy();
  });

  it("pages through the board", async () => {
    const many = page([row(1, "Alex", 40)], {
      pagination: { page: 0, limit: 25, total: 60, totalPages: 3 },
    });
    const { user, backend } = renderBoard({
      answers: {
        "public.leaderboards.list": (input: BoardInput) =>
          input.page === 1
            ? page([row(26, "Herobrine", 2)], {
                pagination: { page: 1, limit: 25, total: 60, totalPages: 3 },
              })
            : many,
      },
    });
    await screen.findByText("Alex");

    await user.click(screen.getByRole("link", { name: "Go to next page" }));

    expect(await screen.findByText("Herobrine")).toBeTruthy();
    expect(screen.getByText("Showing 26-50 of 60 players")).toBeTruthy();
    expect(
      backend.inputsOf("public.leaderboards.list").slice(-1)[0],
    ).toMatchObject({
      page: 1,
    });
  });

  it("ranks a single stat picked from the address", async () => {
    const { backend } = renderBoard({
      path: "/leaderboards?stat=mined/diamond_ore",
      answers: {
        "public.leaderboards.stat": page([row(1, "Alex", 342)]),
      },
    });

    expect(await screen.findByText("342")).toBeTruthy();
    expect(
      screen.getByText(
        "Every player ranked on diamond ore (mined), totals across every season.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("combobox").textContent).toContain(
      "Diamond Ore · Mined",
    );
    const input = backend.inputsOf("public.leaderboards.stat")[0] as StatInput;
    expect(input).toEqual({
      category: "minecraft:mined",
      item: "minecraft:diamond_ore",
      page: 0,
      limit: 25,
    });
    expect(backend.routes()).not.toContain("public.leaderboards.list");
  });

  it("names the mod of a modded stat", async () => {
    renderBoard({
      path: "/leaderboards?stat=mined/create:zinc_ore",
      answers: { "public.leaderboards.stat": page([row(1, "Alex", 9)]) },
    });

    expect(
      await screen.findByText(
        "Every player ranked on zinc ore (mined, Create), totals across every season.",
      ),
    ).toBeTruthy();
  });

  it("goes back to all records from a stat", async () => {
    const { user } = renderBoard({
      path: "/leaderboards?stat=mined/diamond_ore",
      answers: { "public.leaderboards.stat": page([row(1, "Alex", 342)]) },
    });
    await screen.findByText("342");

    await user.click(
      screen.getByRole("button", { name: "Back to all records" }),
    );

    expect(await screen.findByText("40 records")).toBeTruthy();
    expect(screen.getByTestId("search").textContent).toBe("");
  });

  it("opens a player's records and ranks the stat picked from them", async () => {
    const { user } = renderBoard({
      answers: {
        "public.leaderboards.recordsHeld": [
          {
            category: "minecraft:mined",
            item: "minecraft:diamond_ore",
            value: 342,
            holders: 10,
            runnerUp: 300,
          },
        ],
        "public.leaderboards.stat": page([row(1, "Alex", 342)]),
      },
    });
    await screen.findByText("Alex");

    await user.click(within(rowOf("Alex")).getByRole("button"));
    expect(
      within(rowOf("Alex"))
        .getAllByRole("button")[0]
        .getAttribute("aria-expanded"),
    ).toBe("true");
    await user.click(
      await screen.findByRole("button", { name: /Diamond Ore/ }),
    );

    await waitFor(() =>
      expect(screen.getByTestId("search").textContent).toBe(
        "?stat=mined%2Fdiamond_ore",
      ),
    );
  });

  it("shows a player's activity on the other boards", async () => {
    const { user, backend } = renderBoard({
      path: "/leaderboards?board=playtime",
      answers: {
        "public.leaderboards.list": page([row(1, "Alex", 7200)]),
        "public.leaderboards.activity": {
          online: false,
          currentSessionSeconds: null,
          totalSeconds: 7200,
          currentStreak: 2,
          mostActiveDay: "Saturday",
          days: {},
          today: "2026-11-28",
        },
      },
    });
    await screen.findByText("Alex");

    await user.click(within(rowOf("Alex")).getByRole("button"));

    expect(await screen.findByText("Saturday")).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Records held" })).toBeNull();
    expect(backend.inputsOf("public.leaderboards.activity")[0]).toEqual({
      minecraftUuid: row(1, "Alex", 0).minecraftUuid,
    });
  });

  it("closes an open row when it is clicked again", async () => {
    const { user } = renderBoard({
      answers: { "public.leaderboards.recordsHeld": [] },
    });
    await screen.findByText("Alex");
    const toggle = () => within(rowOf("Alex")).getAllByRole("button")[0];

    await user.click(toggle());
    expect(
      await screen.findByText("No contested records right now."),
    ).toBeTruthy();
    await user.click(toggle());

    expect(toggle().getAttribute("aria-expanded")).toBe("false");
  });
});
