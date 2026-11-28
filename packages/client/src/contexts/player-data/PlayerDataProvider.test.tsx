import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  SocketEvent,
  type InitialDataPayload,
  type PlayerData,
  type PlayersUpdatePayload,
} from "@createrington/shared/socket";
import { PlayerDataProvider, usePlayerData } from "@/contexts/player-data";
import { renderWith } from "@/test/render";
import { fakeSocket } from "@/test/socket";

const STEVE: PlayerData = {
  uuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  username: "Steve",
  serverId: 1,
  sessionStart: "2026-11-28T10:00:00.000Z",
  sessionDuration: 7200,
};

const ALEX: PlayerData = {
  uuid: "ec561538-f3fd-461d-aff5-086b22154bce",
  username: "Alex",
  serverId: 2,
  sessionStart: "2026-11-28T11:30:00.000Z",
  sessionDuration: 1800,
};

const NOTCH: PlayerData = {
  uuid: "069a79f4-44e9-4726-a5be-fca90e38aaf5",
  username: "Notch",
  serverId: 1,
  sessionStart: "2026-11-28T11:59:00.000Z",
  sessionDuration: 60,
};

function snapshotWith(players: PlayerData[]): InitialDataPayload {
  return {
    servers: [],
    players,
    messages: {},
    timestamp: "2026-11-28T12:00:00.000Z",
  };
}

function update(
  patch: Omit<PlayersUpdatePayload, "serverId" | "timestamp">,
): PlayersUpdatePayload {
  return { serverId: 1, timestamp: "2026-11-28T12:00:00.000Z", ...patch };
}

function Roster() {
  const { players, loading, getServerPlayers, isPlayerOnline } =
    usePlayerData();
  if (loading) return <p>Loading players</p>;
  return (
    <div>
      <p>Online: {players.map((player) => player.username).join(", ")}</p>
      <p>
        Server 1:{" "}
        {getServerPlayers(1)
          .map((player) => player.username)
          .join(", ")}
      </p>
      <p>Steve {isPlayerOnline(STEVE.uuid) ? "is online" : "is away"}</p>
      <p>
        Since{" "}
        {players.map((player) => player.sessionStart.toISOString()).join(", ")}
      </p>
    </div>
  );
}

function renderRoster(players: PlayerData[]) {
  const socket = fakeSocket({ snapshot: snapshotWith(players) });
  const rendered = renderWith(
    <PlayerDataProvider>
      <Roster />
    </PlayerDataProvider>,
    { socket },
  );
  return { ...rendered, socket };
}

describe("PlayerDataProvider", () => {
  it("lists the players online from the snapshot, with session starts as dates", async () => {
    renderRoster([STEVE, ALEX]);

    expect(await screen.findByText("Online: Steve, Alex")).toBeTruthy();
    expect(screen.getByText("Server 1: Steve")).toBeTruthy();
    expect(screen.getByText("Steve is online")).toBeTruthy();
    expect(
      screen.getByText(`Since ${STEVE.sessionStart}, ${ALEX.sessionStart}`),
    ).toBeTruthy();
  });

  it("adds a player who joins and removes one who leaves", async () => {
    const { socket } = renderRoster([STEVE]);
    await screen.findByText("Online: Steve");

    act(() =>
      socket.emit(
        SocketEvent.UPDATE_PLAYERS,
        update({ type: "join", player: NOTCH }),
      ),
    );
    expect(screen.getByText("Server 1: Steve, Notch")).toBeTruthy();

    act(() =>
      socket.emit(
        SocketEvent.UPDATE_PLAYERS,
        update({ type: "leave", player: STEVE }),
      ),
    );
    expect(screen.getByText("Online: Notch")).toBeTruthy();
    expect(screen.getByText("Steve is away")).toBeTruthy();
  });

  it("replaces everyone on a sync", async () => {
    const { socket } = renderRoster([STEVE]);
    await screen.findByText("Online: Steve");

    act(() =>
      socket.emit(
        SocketEvent.UPDATE_PLAYERS,
        update({ type: "sync", players: [ALEX, NOTCH] }),
      ),
    );

    expect(screen.getByText("Online: Alex, Notch")).toBeTruthy();
  });

  it("ignores updates that carry no players", async () => {
    const { socket } = renderRoster([STEVE]);
    await screen.findByText("Online: Steve");

    act(() => {
      socket.emit(SocketEvent.UPDATE_PLAYERS, update({ type: "sync" }));
      socket.emit(SocketEvent.UPDATE_PLAYERS, update({ type: "join" }));
    });

    expect(screen.getByText("Online: Steve")).toBeTruthy();
  });
});
