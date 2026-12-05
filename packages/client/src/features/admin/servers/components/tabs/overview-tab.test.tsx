import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import type { OnlinePlayer } from "@/contexts/player-data/types";
import { OverviewTab } from "@/features/admin/servers/components/tabs/overview-tab";
import { renderWith } from "@/test/render";

type Detail = RouterOutput["admin"]["servers"]["get"];
type Entry = Detail["leaderboard"][number];

const STEVE = "8667ba71-b85a-4004-af54-457a9734eed7";
const ALEX = "ec561538-f3fd-461d-aff5-086b22154bce";

const LEADER: Entry = {
  playerMinecraftUuid: STEVE,
  serverId: 1,
  totalSeconds: 360000,
  totalSessions: 40,
  avgSessionSeconds: 9000,
  firstSeen: "2026-01-01T10:00:00.000Z",
  lastSeen: "2026-11-27T10:00:00.000Z",
  minecraftUsername: "Steve",
};

function detail(leaderboard: Entry[]): Detail {
  return {
    server: {
      serverId: 1,
      serverName: "Survival",
      serverSlug: "survival",
      maxPlayers: 50,
      status: "online",
      maintenance: false,
      playerCount: 1,
      ip: "10.0.0.1",
      port: 25565,
      players: [],
      lastChecked: "2026-11-28T10:00:00.000Z",
    },
    stats: { uniquePlayers: 1, totalHours: 100, avgSessionSeconds: 9000 },
    leaderboard,
  };
}

const ONLINE: OnlinePlayer[] = [
  {
    uuid: ALEX,
    username: "Alex",
    serverId: 1,
    sessionStart: new Date("2026-11-28T10:00:00.000Z"),
    sessionDuration: 5400,
  },
  {
    uuid: STEVE,
    username: "Steve",
    serverId: 2,
    sessionStart: new Date("2026-11-28T10:00:00.000Z"),
    sessionDuration: 60,
  },
];

describe("OverviewTab", () => {
  it("lists only the players online on this server", () => {
    renderWith(<OverviewTab serverId={1} serverData={detail([])} />, {
      players: ONLINE,
    });

    expect(screen.getByText("Online Players (1)")).toBeTruthy();
    const alex = screen.getByRole("link", { name: /Alex/ });
    expect(alex.getAttribute("href")).toBe(`/admin/players/${ALEX}`);
    expect(screen.queryByRole("link", { name: /Steve/ })).toBeNull();
  });

  it("ranks the top players by hours", () => {
    renderWith(<OverviewTab serverId={1} serverData={detail([LEADER])} />);

    const row = screen.getByRole("link", { name: /Steve/ }).closest("tr")!;
    expect(within(row).getByText("1")).toBeTruthy();
    expect(within(row).getByText("100h")).toBeTruthy();
    expect(within(row).getByText("40")).toBeTruthy();
  });

  it("says when nobody is online and nobody has played", () => {
    renderWith(<OverviewTab serverId={1} serverData={detail([])} />);

    expect(screen.getByText("No players currently online")).toBeTruthy();
    expect(screen.getByText("No playtime data yet")).toBeTruthy();
  });
});
