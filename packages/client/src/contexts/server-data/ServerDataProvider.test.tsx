import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  SocketEvent,
  type ServerStatus,
  type ServerStatusUpdatePayload,
} from "@createrington/shared/socket";
import { ServerDataProvider, useServerData } from "@/contexts/server-data";
import { renderWith } from "@/test/render";
import { fakeSocket } from "@/test/socket";

const MAIN: ServerStatus = {
  serverId: 1,
  serverName: "Rails 'n Sails",
  serverSlug: "main",
  online: true,
  maintenance: false,
  scheduledMaintenance: null,
  playerCount: 12,
  maxPlayers: 50,
  lastUpdate: "2026-11-28T12:00:00.000Z",
};

const CREATIVE: ServerStatus = {
  ...MAIN,
  serverId: 2,
  serverName: "Creative",
  serverSlug: "creative",
  online: false,
  playerCount: 0,
  maxPlayers: 20,
};

function statusUpdate(
  patch: Partial<ServerStatusUpdatePayload>,
): ServerStatusUpdatePayload {
  return {
    serverId: 1,
    serverSlug: "main",
    online: true,
    maintenance: false,
    scheduledMaintenance: null,
    playerCount: 12,
    maxPlayers: 50,
    timestamp: "2026-11-28T12:05:00.000Z",
    ...patch,
  };
}

function Status() {
  const { servers, stats, loading, getServer } = useServerData();
  if (loading) return <p>Loading servers</p>;
  return (
    <div>
      {servers.map((server) => (
        <p key={server.serverId}>
          {server.serverName} ({server.serverSlug}):{" "}
          {server.maintenance
            ? "maintenance"
            : server.online
              ? `${server.playerCount}/${server.maxPlayers}`
              : "offline"}
        </p>
      ))}
      <p>
        {stats.online}/{stats.total} up, {stats.totalPlayers}/
        {stats.totalCapacity} players
      </p>
      <p>Main updated {getServer(1)?.lastUpdate ?? "never"}</p>
    </div>
  );
}

function renderStatus(servers: ServerStatus[]) {
  const socket = fakeSocket({
    snapshot: {
      servers,
      players: [],
      messages: {},
      timestamp: "2026-11-28T12:00:00.000Z",
    },
  });
  const rendered = renderWith(
    <ServerDataProvider>
      <Status />
    </ServerDataProvider>,
    { socket },
  );
  return { ...rendered, socket };
}

describe("ServerDataProvider", () => {
  it("lists the servers from the snapshot with their totals", async () => {
    renderStatus([MAIN, CREATIVE]);

    expect(
      await screen.findByText("Rails 'n Sails (main): 12/50"),
    ).toBeTruthy();
    expect(screen.getByText("Creative (creative): offline")).toBeTruthy();
    expect(screen.getByText("1/2 up, 12/70 players")).toBeTruthy();
  });

  it("applies a live status update and keeps the server's name", async () => {
    const { socket } = renderStatus([MAIN]);
    await screen.findByText("Rails 'n Sails (main): 12/50");

    act(() =>
      socket.emit(
        SocketEvent.UPDATE_SERVER_STATUS,
        statusUpdate({ playerCount: 20, maintenance: true }),
      ),
    );

    expect(screen.getByText("Rails 'n Sails (main): maintenance")).toBeTruthy();
    expect(screen.getByText("1/1 up, 20/50 players")).toBeTruthy();
    expect(
      screen.getByText("Main updated 2026-11-28T12:05:00.000Z"),
    ).toBeTruthy();
  });

  it("adds a server it had not heard of under a placeholder name", async () => {
    const { socket } = renderStatus([]);
    await screen.findByText("0/0 up, 0/0 players");

    act(() =>
      socket.emit(
        SocketEvent.UPDATE_SERVER_STATUS,
        statusUpdate({ serverId: 9, serverSlug: "event", playerCount: 3 }),
      ),
    );

    expect(screen.getByText("Server 9 (event): 3/50")).toBeTruthy();
  });
});
