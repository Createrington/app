import { screen, within } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { AdminDashboard } from "@/features/admin/AdminDashboard";
import { deferred, fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Output = RouterOutput;
type Ban = Output["admin"]["players"]["bans"]["listRecent"]["bans"][number];
type Log = Output["admin"]["logs"]["list"]["items"][number];

const PROFILE: Output["admin"]["dashboard"]["profile"] = {
  adminSince: "2026-03-01T10:00:00.000Z",
  totalActions: 412,
  recentActions: 17,
};

const PLAYER_STATS: Output["admin"]["players"]["players"]["stats"] = {
  total: 120,
  online: 7,
  registered: { today: 2, thisWeek: 9, thisMonth: 30 },
  balance: { total: "125000", average: "1041.67", median: "500" },
};

const SERVERS: Output["admin"]["servers"]["list"] = {
  servers: [
    {
      serverId: 1,
      serverName: "Survival",
      serverSlug: "survival",
      maxPlayers: 50,
      status: "online",
      maintenance: false,
      playerCount: 4,
      ip: "10.0.0.1",
      port: 25565,
      players: [],
      lastChecked: "2026-11-28T10:00:00.000Z",
      stats: {
        uniquePlayers: 120,
        totalHours: 4500,
        totalSessions: 900,
        avgSessionSeconds: 3600,
      },
    },
  ],
  totals: {
    totalServers: 2,
    onlineServers: 1,
    totalPlayersOnline: 4,
    totalHours: 5200,
  },
};

const WAITLIST: Output["admin"]["waitlists"]["stats"] = {
  total: 42,
  queued: 12,
  promoted: 3,
  registered: 25,
  expired: 2,
  joinedMinecraft: 20,
  signups: { today: 1, thisWeek: 6, thisMonth: 15 },
};

const BAN: Ban = {
  id: 21,
  playerMinecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  banType: "temporary",
  reason: "X-ray",
  bannedByDiscordId: "100000000000000002",
  bannedByUsername: "alex",
  bannedAt: "2026-11-25T10:00:00.000Z",
  expiresAt: "2026-12-05T10:00:00.000Z",
  unbanned: false,
  unbannedByDiscordId: null,
  unbannedByUsername: null,
  unbannedAt: null,
  unbanReason: null,
  serverId: 1,
  metadata: null,
};

const LOG: Log = {
  id: 1,
  adminDiscordId: "100000000000000002",
  adminUsername: "alex",
  actionType: "player_ban",
  description: null,
  targetPlayerUuid: null,
  targetPlayerName: "Steve",
  tableName: null,
  fieldName: null,
  oldValue: null,
  newValue: null,
  reason: null,
  serverId: null,
  performedAt: "2026-11-27T10:00:00.000Z",
  metadata: null,
};

const COMMANDS: Output["admin"]["dashboard"]["commandStats"] = {
  topCommands: [
    { commandName: "balance", count: 40 },
    { commandName: "pay", count: 10 },
  ],
  totalToday: 55,
};

function Where() {
  return <p>at {useLocation().pathname}</p>;
}

function renderPage(answers: Record<string, unknown> = {}) {
  return renderWith(
    <>
      <AdminDashboard />
      <Where />
    </>,
    {
      answers: {
        "admin.dashboard.profile": PROFILE,
        "admin.players.players.stats": PLAYER_STATS,
        "admin.servers.list": SERVERS,
        "admin.waitlists.stats": WAITLIST,
        "admin.players.bans.listRecent": { bans: [BAN] },
        "admin.logs.list": {
          items: [LOG],
          pagination: { page: 0, limit: 8, total: 1, totalPages: 1 },
        },
        "admin.dashboard.commandStats": COMMANDS,
        ...answers,
      },
      user: ADMIN,
      path: "/admin/dashboard",
    },
  );
}

describe("AdminDashboard", () => {
  it("shows a loading state until the core numbers arrive", async () => {
    const pending = deferred();
    renderPage({ "admin.dashboard.profile": pending.promise });

    expect(
      await screen.findByRole("status", { name: "Loading dashboard..." }),
    ).toBeTruthy();
    pending.resolve(PROFILE);
    await screen.findByRole("heading", { name: "Dashboard" });
  });

  it("greets the admin with their activity", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Alex" })).toBeTruthy();
    expect(screen.getByText("412")).toBeTruthy();
    expect(screen.getByText("17")).toBeTruthy();
    expect(screen.getByText(/^Admin since /)).toBeTruthy();
  });

  it("sums up players, servers and the waitlist", async () => {
    renderPage();

    expect(await screen.findByText("7 online")).toBeTruthy();
    expect(screen.getByText("1/2")).toBeTruthy();
    expect(screen.getByText("4 players online")).toBeTruthy();
    expect(screen.getByText("6 new this week")).toBeTruthy();
    expect(screen.getByText("2 today")).toBeTruthy();
  });

  it("lists recent bans, activity and top commands", async () => {
    renderPage();

    const ban = (await screen.findByText("X-ray")).closest("tr")!;
    expect(within(ban).getByText("8667ba71")).toBeTruthy();
    expect(within(ban).getByText("temporary")).toBeTruthy();
    expect(await screen.findByText("player_ban")).toBeTruthy();
    expect(await screen.findByText("/balance")).toBeTruthy();
    expect(screen.getByText("55 executions today")).toBeTruthy();
  });

  it("asks for the five latest bans and the eight latest log entries", async () => {
    const { backend } = renderPage();

    await screen.findByText("X-ray");
    expect(backend.inputsOf("admin.players.bans.listRecent")).toEqual([
      { limit: 5, activeOnly: false },
    ]);
    expect(backend.inputsOf("admin.logs.list")).toEqual([
      { page: 0, limit: 8, orderBy: "performedAt", orderDirection: "desc" },
    ]);
  });

  it("opens a server from the overview", async () => {
    const { user } = renderPage();

    await user.click(await screen.findByRole("button", { name: /Survival/ }));

    expect(screen.getByText("at /admin/servers/1")).toBeTruthy();
  });

  it("goes to the waitlist", async () => {
    const { user } = renderPage();

    await user.click(
      await screen.findByRole("button", { name: /Manage Waitlist/ }),
    );

    expect(screen.getByText("at /admin/waitlist")).toBeTruthy();
  });

  it("says when the side panels are empty", async () => {
    renderPage({
      "admin.players.bans.listRecent": { bans: [] },
      "admin.logs.list": {
        items: [],
        pagination: { page: 0, limit: 8, total: 0, totalPages: 0 },
      },
      "admin.dashboard.commandStats": { topCommands: [], totalToday: 0 },
    });

    expect(await screen.findByText("No recent bans")).toBeTruthy();
    expect(await screen.findByText("No recent activity")).toBeTruthy();
    expect(await screen.findByText("No command usage yet")).toBeTruthy();
  });

  it("keeps the page when only a side panel fails", async () => {
    renderPage({
      "admin.dashboard.commandStats": fails(
        "INTERNAL_SERVER_ERROR",
        "Command stats down",
      ),
    });

    expect(await screen.findByText("Command stats down")).toBeTruthy();
    expect(screen.getByText("7 online")).toBeTruthy();
  });

  it("shows the error and retries when a core number fails", async () => {
    const { user, backend } = renderPage({
      "admin.waitlists.stats": fails("INTERNAL_SERVER_ERROR", "Waitlist down"),
    });

    expect(await screen.findByText("Waitlist down")).toBeTruthy();
    backend.answer("admin.waitlists.stats", WAITLIST);
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("6 new this week")).toBeTruthy();
  });
});
