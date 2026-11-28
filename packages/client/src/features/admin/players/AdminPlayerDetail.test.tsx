import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ServerStatus } from "@createrington/shared/socket";
import type { RouterOutput } from "@/lib/trpc";
import { AdminPlayersProvider } from "@/contexts/admin/AdminPlayersProvider";
import type { OnlinePlayer } from "@/contexts/player-data/types";
import { AdminPlayerDetail } from "@/features/admin/players/AdminPlayerDetail";
import { deferred, fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Detail = RouterOutput["admin"]["players"]["players"]["get"];
type Strike = Detail["strikes"]["all"][number];
type Ban = Detail["bans"]["history"][number];

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

const STRIKE: Strike = {
  id: 11,
  playerMinecraftUuid: UUID,
  classification: "griefing",
  description: "Broke the spawn build",
  severity: 3,
  issuedByDiscordId: "100000000000000002",
  issuedByUsername: "alex",
  issuedAt: "2026-11-10T10:00:00.000Z",
  removed: false,
  removedByDiscordId: null,
  removedByUsername: null,
  removedAt: null,
  removalReason: null,
  serverId: 1,
  metadata: null,
};

const REMOVED_STRIKE: Strike = {
  ...STRIKE,
  id: 12,
  severity: 1,
  description: "Spam in chat",
  removed: true,
  removedByDiscordId: "100000000000000002",
  removedByUsername: "alex",
  removedAt: "2026-11-12T10:00:00.000Z",
  removalReason: "mistake",
};

const TEMP_BAN: Ban = {
  id: 21,
  playerMinecraftUuid: UUID,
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

const STALE_BAN: Ban = {
  ...TEMP_BAN,
  id: 22,
  reason: "Spawn killing",
  bannedAt: "2026-11-01T10:00:00.000Z",
  expiresAt: "2026-11-08T10:00:00.000Z",
};

const LIFTED_BAN: Ban = {
  ...TEMP_BAN,
  id: 23,
  reason: "Duping",
  bannedAt: "2026-10-01T10:00:00.000Z",
  expiresAt: "2026-10-08T10:00:00.000Z",
  unbanned: true,
  unbannedByDiscordId: "100000000000000002",
  unbannedByUsername: "alex",
  unbannedAt: "2026-10-02T10:00:00.000Z",
  unbanReason: "appeal",
};

const DETAIL: Detail = {
  player: {
    id: 1,
    minecraftUuid: UUID,
    minecraftUsername: "Steve",
    discordId: "100000000000000001",
    online: false,
    lastSeen: "2026-11-27T10:00:00.000Z",
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-11-27T10:00:00.000Z",
    currentServerId: null,
    logoutX: 120,
    logoutY: 64,
    logoutZ: -300,
    logoutDimension: "minecraft:the_nether",
  },
  balance: {
    minecraftUuid: UUID,
    balance: "1234.5",
    updatedAt: "2026-11-27T10:00:00.000Z",
  },
  playtime: {
    summary: [
      {
        playerMinecraftUuid: UUID,
        serverId: 1,
        totalSeconds: "37800",
        totalSessions: 14,
        firstSeen: "2026-01-01T10:00:00.000Z",
        lastSeen: "2026-11-27T10:00:00.000Z",
        avgSessionSeconds: "2700",
        updatedAt: "2026-11-27T10:00:00.000Z",
      },
    ],
    totalSeconds: 37800,
    totalSessions: 14,
  },
  tickets: { total: 3, open: 1 },
  waitlist: null,
  strikes: {
    all: [STRIKE, REMOVED_STRIKE],
    active: [STRIKE],
    activeCount: 1,
    totalCount: 2,
  },
  bans: {
    current: TEMP_BAN,
    history: [TEMP_BAN, STALE_BAN, LIFTED_BAN],
    active: [TEMP_BAN, STALE_BAN],
    activeCount: 2,
    totalCount: 3,
  },
};

const CLEAN: Detail = {
  ...DETAIL,
  balance: null,
  strikes: { all: [], active: [], activeCount: 0, totalCount: 0 },
  bans: {
    current: null,
    history: [],
    active: [],
    activeCount: 0,
    totalCount: 0,
  },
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

function renderDetail(
  detail: unknown,
  options: { players?: OnlinePlayer[] } = {},
) {
  return renderWith(
    <AdminPlayersProvider>
      <AdminPlayerDetail />
    </AdminPlayersProvider>,
    {
      answers: {
        "admin.players.players.get": detail,
        "admin.parties.playerStatus": { party: null, allyOf: [] },
        "admin.overlay.get": null,
        "admin.workshops.bans.listForUser": [],
      },
      user: ADMIN,
      servers: SERVERS,
      players: options.players ?? [],
      path: `/admin/players/${UUID}`,
      route: "/admin/players/:id",
    },
  );
}

describe("AdminPlayerDetail", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-28T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a loading state while the player loads", async () => {
    const pending = deferred();
    renderDetail(pending.promise);

    expect(
      await screen.findByRole("status", { name: "Loading player data..." }),
    ).toBeTruthy();
    pending.resolve(DETAIL);
    await screen.findByRole("heading", { name: "Steve" });
  });

  it("asks for the player in the address", async () => {
    const { backend } = renderDetail(DETAIL);

    await screen.findByRole("heading", { name: "Steve" });
    expect(backend.inputsOf("admin.players.players.get")).toEqual([
      { id: UUID },
    ]);
  });

  it("shows the player summary with balance, playtime and offenses", async () => {
    renderDetail(DETAIL);

    expect(await screen.findByRole("heading", { name: "Steve" })).toBeTruthy();
    expect(screen.getByText("$1,234.50")).toBeTruthy();
    expect(screen.getByText("10h")).toBeTruthy();
    expect(screen.getAllByText("14 sessions")).toHaveLength(2);
    expect(screen.getByText("5 total")).toBeTruthy();
    expect(screen.getByText("1 open")).toBeTruthy();
    expect(screen.getByText("Not in a party")).toBeTruthy();
  });

  it("counts the player's active strikes in the header", async () => {
    renderDetail(DETAIL);

    expect(await screen.findByText("1 Strike")).toBeTruthy();
  });

  it("counts several active strikes in the plural", async () => {
    renderDetail({
      ...DETAIL,
      strikes: { ...DETAIL.strikes, activeCount: 3 },
    });

    expect(await screen.findByText("3 Strikes")).toBeTruthy();
  });

  it("shows where an offline player logged out", async () => {
    renderDetail(DETAIL);

    expect(await screen.findByText("120, 64, -300")).toBeTruthy();
    expect(screen.getByText("Offline")).toBeTruthy();
  });

  it("names the server an online player is on", async () => {
    renderDetail(DETAIL, {
      players: [
        {
          uuid: UUID,
          username: "Steve",
          serverId: 1,
          sessionStart: new Date("2026-11-28T11:00:00.000Z"),
          sessionDuration: 3600,
        },
      ],
    });

    await screen.findByRole("heading", { name: "Steve" });
    expect(screen.getByText("Online")).toBeTruthy();
    expect(screen.getAllByText("Survival").length).toBeGreaterThan(0);
    expect(screen.queryByText("120, 64, -300")).toBeNull();
  });

  it("lists playtime by server on the overview", async () => {
    renderDetail(DETAIL);

    expect(await screen.findByText("10h 30m")).toBeTruthy();
    expect(screen.getByText("Avg: 45m")).toBeTruthy();
  });

  it("lists active and removed strikes", async () => {
    const { user } = renderDetail(DETAIL);

    await screen.findByRole("heading", { name: "Steve" });
    await user.click(screen.getByRole("tab", { name: "Strikes" }));

    expect(screen.getByText("Broke the spawn build")).toBeTruthy();
    expect(screen.getByText("Severity 3")).toBeTruthy();
    expect(screen.getByText("Removed Strikes")).toBeTruthy();
    expect(screen.getByText("Spam in chat")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Remove" })).toHaveLength(1);
  });

  it("opens the remove strike dialog for the picked strike", async () => {
    const { user } = renderDetail(DETAIL);

    await screen.findByRole("heading", { name: "Steve" });
    await user.click(screen.getByRole("tab", { name: "Strikes" }));
    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(screen.getByRole("dialog", { name: "Remove Strike" })).toBeTruthy();
  });

  it("says when a player has no strikes or bans", async () => {
    const { user } = renderDetail(CLEAN);

    await screen.findByRole("heading", { name: "Steve" });
    await user.click(screen.getByRole("tab", { name: "Strikes" }));
    expect(screen.getByText("No active strikes")).toBeTruthy();

    await user.click(screen.getByRole("tab", { name: "Bans" }));
    expect(screen.getByText("No active bans")).toBeTruthy();
    expect(screen.getByText("$0")).toBeTruthy();
  });

  it("flags the current ban and an expired one that still needs cleanup", async () => {
    const { user } = renderDetail(DETAIL);

    await screen.findByRole("heading", { name: "Steve" });
    await user.click(screen.getByRole("tab", { name: "Bans" }));

    expect(screen.getByText("Player is currently banned")).toBeTruthy();
    const stale = screen.getByText("Spawn killing").parentElement!;
    expect(within(stale).getByText("Needs Cleanup")).toBeTruthy();
    expect(within(stale).getByText("Expired")).toBeTruthy();
    const lifted = screen.getByText("Duping").parentElement!;
    expect(
      within(lifted).getByText(/Lifted by alex on .* - appeal/),
    ).toBeTruthy();
  });

  it("dates the expiry of a lifted temporary ban instead of repeating the word", async () => {
    const { user } = renderDetail(DETAIL);

    await screen.findByRole("heading", { name: "Steve" });
    await user.click(screen.getByRole("tab", { name: "Bans" }));

    const lifted = screen.getByText("Duping").parentElement!;
    expect(within(lifted).getByText(/^Expired: .*2026/)).toBeTruthy();
  });

  it("opens the unban dialog for the picked ban", async () => {
    const { user } = renderDetail(DETAIL);

    await screen.findByRole("heading", { name: "Steve" });
    await user.click(screen.getByRole("tab", { name: "Bans" }));
    await user.click(screen.getAllByRole("button", { name: "Unban" })[1]);

    const dialog = screen.getByRole("dialog", { name: "Unban Player" });
    expect(within(dialog).getByText("#22")).toBeTruthy();
  });

  it("opens the balance dialog with the current balance", async () => {
    const { user } = renderDetail(DETAIL);

    await screen.findByRole("heading", { name: "Steve" });
    await user.click(screen.getByRole("button", { name: "Adjust Balance" }));

    const dialog = screen.getByRole("dialog", { name: "Adjust Balance" });
    expect(within(dialog).getByText("$1,234.50")).toBeTruthy();
  });

  it("says the player was not found and links back", async () => {
    const { user } = renderDetail(fails("NOT_FOUND", "Player not found"));

    expect(await screen.findByText("Player not found")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Try Again" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Back to Players" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Back to Players" }),
      ).toBeNull(),
    );
  });

  it("offers a retry for any other failure", async () => {
    const { user, backend } = renderDetail(
      fails("INTERNAL_SERVER_ERROR", "Database is down"),
    );

    expect(await screen.findByText("Database is down")).toBeTruthy();
    backend.answer("admin.players.players.get", DETAIL);
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByRole("heading", { name: "Steve" })).toBeTruthy();
  });
});
