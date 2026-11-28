import { screen, within } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import type { ServerStatus } from "@createrington/shared/socket";
import type { RouterOutput } from "@/lib/trpc";
import { AdminServers } from "@/features/admin/AdminServers";
import { deferred, fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type List = RouterOutput["admin"]["servers"]["list"];
type Row = List["servers"][number];

const SURVIVAL: Row = {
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
};

const CREATIVE: Row = {
  ...SURVIVAL,
  serverId: 2,
  serverName: "Creative",
  serverSlug: "creative",
  status: "offline",
  playerCount: 0,
  port: 25566,
  stats: { ...SURVIVAL.stats, avgSessionSeconds: 1200 },
};

const LIST: List = {
  servers: [SURVIVAL, CREATIVE],
  totals: {
    totalServers: 2,
    onlineServers: 1,
    totalPlayersOnline: 4,
    totalHours: 5200,
  },
};

const LIVE_SURVIVAL: ServerStatus = {
  serverId: 1,
  serverName: "Survival",
  serverSlug: "survival",
  online: true,
  maintenance: true,
  scheduledMaintenance: null,
  playerCount: 9,
  maxPlayers: 50,
  lastUpdate: "2026-11-28T10:05:00.000Z",
};

function Where() {
  return <p>at {useLocation().pathname}</p>;
}

function renderPage(list: unknown, servers: ServerStatus[] = []) {
  return renderWith(
    <>
      <AdminServers />
      <Where />
    </>,
    {
      answers: { "admin.servers.list": list, "admin.overlay.get": null },
      user: ADMIN,
      servers,
      path: "/admin/servers",
    },
  );
}

function card(name: string) {
  return screen.getByText(name).closest("[data-slot=card]") as HTMLElement;
}

describe("AdminServers", () => {
  it("shows a loading state while the servers load", async () => {
    const pending = deferred();
    renderPage(pending.promise);

    expect(
      await screen.findByRole("status", { name: "Loading servers..." }),
    ).toBeTruthy();
    pending.resolve(LIST);
    await screen.findByText("Survival");
  });

  it("totals every server and averages their sessions", async () => {
    renderPage(LIST);

    expect(await screen.findByText("1 online")).toBeTruthy();
    expect(screen.getByText("5,200h")).toBeTruthy();
    expect(screen.getByText("40m")).toBeTruthy();
  });

  it("shows each server with its address, players and stats", async () => {
    renderPage(LIST);

    await screen.findByText("Survival");
    const survival = card("Survival");
    expect(within(survival).getByText("10.0.0.1:25565")).toBeTruthy();
    expect(within(survival).getByText("4 / 50")).toBeTruthy();
    expect(within(survival).getByText("Online")).toBeTruthy();
    expect(within(survival).getByText("4,500")).toBeTruthy();
    expect(within(card("Creative")).getByText("Offline")).toBeTruthy();
  });

  it("prefers the live state pushed over the socket", async () => {
    renderPage(LIST, [LIVE_SURVIVAL]);

    await screen.findByText("Survival");
    expect(within(card("Survival")).getByText("9 / 50")).toBeTruthy();
    expect(within(card("Survival")).getByText("Maintenance")).toBeTruthy();
  });

  it("opens a server from its card", async () => {
    const { user } = renderPage(LIST);

    await user.click(await screen.findByText("Creative"));

    expect(screen.getByText("at /admin/servers/2")).toBeTruthy();
  });

  it("offers a retry when the servers fail to load", async () => {
    const { user, backend } = renderPage(
      fails("INTERNAL_SERVER_ERROR", "Playtime manager offline"),
    );

    expect(await screen.findByText("Playtime manager offline")).toBeTruthy();
    backend.answer("admin.servers.list", LIST);
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("Survival")).toBeTruthy();
  });
});
