import { screen, waitFor, within } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import type { ServerStatus } from "@createrington/shared/socket";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { AdminPlayersProvider } from "@/contexts/admin/AdminPlayersProvider";
import type { OnlinePlayer } from "@/contexts/player-data/types";
import { AdminPlayers } from "@/features/admin/players/AdminPlayers";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Players = RouterOutput["admin"]["players"]["players"];
type Row = Players["list"]["items"][number];
type ListInput = RouterInput["admin"]["players"]["players"]["list"];

const STEVE: Row = {
  id: 1,
  minecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  minecraftUsername: "Steve",
  discordId: "100000000000000001",
  online: true,
  lastSeen: "2026-11-28T10:00:00.000Z",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-11-28T10:00:00.000Z",
  currentServerId: 1,
  logoutX: null,
  logoutY: null,
  logoutZ: null,
  logoutDimension: null,
  activeStrikeCount: 0,
  activeBanCount: 0,
};

const GRIEFER: Row = {
  ...STEVE,
  id: 2,
  minecraftUuid: "1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9",
  minecraftUsername: "Griefer",
  discordId: "100000000000000003",
  online: false,
  activeStrikeCount: 2,
  activeBanCount: 1,
};

const STATS: Players["stats"] = {
  total: 120,
  online: 7,
  registered: { today: 2, thisWeek: 9, thisMonth: 30 },
  balance: { total: "125000", average: "1041.67", median: "500" },
};

const SERVERS: ServerStatus[] = [
  {
    serverId: 1,
    serverName: "Survival",
    serverSlug: "survival",
    online: true,
    maintenance: false,
    scheduledMaintenance: null,
    playerCount: 1,
    maxPlayers: 100,
    lastUpdate: "2026-11-28T10:00:00.000Z",
  },
];

const ONLINE: OnlinePlayer[] = [
  {
    uuid: STEVE.minecraftUuid,
    username: "Steve",
    serverId: 1,
    sessionStart: new Date("2026-11-28T09:00:00.000Z"),
    sessionDuration: 3600,
  },
];

const BASE_INPUT: ListInput = {
  orderBy: "lastSeen",
  orderDirection: "desc",
  includeStrikeCounts: true,
  includeBanCounts: true,
  page: 0,
  limit: 20,
};

function page(items: Row[]): Players["list"] {
  return {
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
  };
}

function Where() {
  return <p>at {useLocation().pathname}</p>;
}

function renderPage(list: unknown = page([STEVE, GRIEFER])) {
  return renderWith(
    <AdminPlayersProvider>
      <AdminPlayers />
      <Where />
    </AdminPlayersProvider>,
    {
      answers: {
        "admin.players.players.stats": STATS,
        "admin.players.players.list": list,
      },
      user: ADMIN,
      servers: SERVERS,
      players: ONLINE,
      path: "/admin/players",
    },
  );
}

function lastList(inputs: unknown[]) {
  return inputs[inputs.length - 1] as ListInput;
}

function rowOf(name: string) {
  return screen.getAllByText(name)[0].closest("tr")!;
}

describe("AdminPlayers", () => {
  it("shows the player stats in dollars", async () => {
    renderPage();

    expect(await screen.findByText("7 currently online")).toBeTruthy();
    expect(screen.getByText("$125,000")).toBeTruthy();
    expect(screen.getByText("Avg: $1,041.67")).toBeTruthy();
    expect(screen.getByText("2 today")).toBeTruthy();
  });

  it("shows who is online and on which server", async () => {
    renderPage();

    await screen.findAllByText("Griefer");
    expect(within(rowOf("Steve")).getByText("Online")).toBeTruthy();
    expect(within(rowOf("Steve")).getByText("Survival")).toBeTruthy();
    expect(within(rowOf("Griefer")).getByText("Offline")).toBeTruthy();
    expect(within(rowOf("Griefer")).getByText("3")).toBeTruthy();
  });

  it("opens a player when their row is clicked", async () => {
    const { user } = renderPage();

    await screen.findAllByText("Griefer");
    await user.click(rowOf("Griefer"));

    expect(
      screen.getByText(`at /admin/players/${GRIEFER.minecraftUuid}`),
    ).toBeTruthy();
  });

  it.each([
    ["Steve", { minecraftUsername: "Steve" }],
    ["100000000000000001", { discordId: "100000000000000001" }],
    [
      "8667BA71B85A4004AF54457A9734EED7",
      { minecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7" },
    ],
  ])("searches %s by what it looks like", async (search, filter) => {
    const { user, backend } = renderPage();

    await screen.findAllByText("Griefer");
    await user.type(
      screen.getByPlaceholderText("Search by username, Discord ID, or UUID..."),
      search,
    );

    await waitFor(() =>
      expect(lastList(backend.inputsOf("admin.players.players.list"))).toEqual({
        ...BASE_INPUT,
        ...filter,
      }),
    );
  });

  it("filters to players with bans", async () => {
    const { user, backend } = renderPage();

    await screen.findAllByText("Griefer");
    await user.click(
      screen
        .getAllByRole("combobox")
        .find((box) => box.textContent === "All Players")!,
    );
    await user.click(await screen.findByRole("option", { name: "With Bans" }));

    await waitFor(() =>
      expect(lastList(backend.inputsOf("admin.players.players.list"))).toEqual({
        ...BASE_INPUT,
        hasBans: true,
      }),
    );
  });

  it("filters to offline players", async () => {
    const { user, backend } = renderPage();

    await screen.findAllByText("Griefer");
    await user.click(
      screen
        .getAllByRole("combobox")
        .find((box) => box.textContent === "All Statuses")!,
    );
    await user.click(await screen.findByRole("option", { name: "Offline" }));

    await waitFor(() =>
      expect(lastList(backend.inputsOf("admin.players.players.list"))).toEqual({
        ...BASE_INPUT,
        online: false,
      }),
    );
  });

  it("hints at the violation filter when it leaves no players", async () => {
    const { user, backend } = renderPage();

    await screen.findAllByText("Griefer");
    backend.answer("admin.players.players.list", page([]));
    await user.click(
      screen
        .getAllByRole("combobox")
        .find((box) => box.textContent === "All Players")!,
    );
    await user.click(
      await screen.findByRole("option", { name: "With Strikes" }),
    );

    expect(await screen.findByText("No players found")).toBeTruthy();
    expect(screen.getByText("Try changing the violation filter")).toBeTruthy();
  });

  it("shows the error when the players fail to load", async () => {
    renderPage(fails("INTERNAL_SERVER_ERROR", "Players unavailable"));

    expect(await screen.findByText(/Players unavailable/)).toBeTruthy();
  });
});
