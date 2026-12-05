import { screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import type { ServerStatus } from "@createrington/shared/socket";
import { PlayerDataContext } from "@/contexts/player-data/context";
import type {
  OnlinePlayer,
  PlayerDataContextType,
} from "@/contexts/player-data/types";
import { OnlinePlayers } from "@/features/online-players/online-players";
import { ADMIN, PLAYER, renderWith } from "@/test/render";

const MINUTE_MS = 60_000;

const MAIN: ServerStatus = {
  serverId: 1,
  serverName: "Rails 'n Sails",
  serverSlug: "main",
  online: true,
  maintenance: false,
  scheduledMaintenance: null,
  playerCount: 2,
  maxPlayers: 8,
  lastUpdate: "2026-11-28T12:00:00.000Z",
};

function online(
  uuid: string,
  username: string,
  minutesAgo: number,
  serverId = 1,
): OnlinePlayer {
  return {
    uuid,
    username,
    serverId,
    sessionStart: new Date(Date.now() - minutesAgo * MINUTE_MS),
    sessionDuration: minutesAgo * 60,
  };
}

const STEVE = online("uuid-steve", "Steve", 125);
const ALEX = online("uuid-alex", "Alex", 5);
const LOBBY = online("uuid-lobby", "Herobrine", 30, 2);

function playerData(
  overrides: Partial<PlayerDataContextType>,
): PlayerDataContextType {
  return {
    players: [],
    loading: false,
    error: null,
    getServerPlayers: () => [],
    isPlayerOnline: () => false,
    refresh: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
}

function cardNames() {
  return screen
    .getAllByText(/^(Steve|Alex|Herobrine)$/)
    .map((node) => node.textContent);
}

describe("OnlinePlayers", () => {
  it("lists the main server players, longest session first", () => {
    renderWith(<OnlinePlayers />, {
      servers: [MAIN],
      players: [ALEX, STEVE, LOBBY],
    });

    expect(screen.getByText("Server Online")).toBeTruthy();
    expect(screen.getByText("2/8 slots")).toBeTruthy();
    expect(
      screen.getByText("2 players currently exploring Rails 'n Sails"),
    ).toBeTruthy();
    expect(cardNames()).toEqual(["Steve", "Alex"]);
    expect(screen.getByText("2h 5m")).toBeTruthy();
  });

  it("shows the server load and the average session", () => {
    renderWith(<OnlinePlayers />, {
      servers: [MAIN],
      players: [ALEX, STEVE],
    });

    const load = screen.getByText("Server load").parentElement;
    const average = screen.getByText("Avg session").parentElement;
    expect(load?.textContent).toContain("25%");
    expect(average?.textContent).toContain("1h 5m");
  });

  it("filters the players by name", async () => {
    const { user } = renderWith(<OnlinePlayers />, {
      servers: [MAIN],
      players: [ALEX, STEVE],
    });

    await user.type(screen.getByPlaceholderText("Search players..."), "ST");

    expect(cardNames()).toEqual(["Steve"]);
    expect(screen.getByText("Showing 1 of 2 online players")).toBeTruthy();
  });

  it("says nobody matches a search without a hit", async () => {
    const { user } = renderWith(<OnlinePlayers />, {
      servers: [MAIN],
      players: [STEVE],
    });

    await user.type(screen.getByPlaceholderText("Search players..."), "zed");

    expect(screen.getByText("No players found")).toBeTruthy();
    expect(screen.getByText('No online player matches "zed"')).toBeTruthy();
  });

  it("invites the first player when the server is empty", () => {
    renderWith(<OnlinePlayers />, { servers: [MAIN] });

    expect(screen.getByText("No one is online")).toBeTruthy();
    expect(screen.queryByPlaceholderText("Search players...")).toBeNull();
  });

  it("says the server is offline when it is down", () => {
    renderWith(<OnlinePlayers />, { servers: [{ ...MAIN, online: false }] });

    expect(screen.getByText("Server Offline", { selector: "p" })).toBeTruthy();
    expect(
      screen.getByText("The server is currently offline. Check back soon!"),
    ).toBeTruthy();
  });

  it("says the server is in maintenance instead of online", () => {
    renderWith(<OnlinePlayers />, {
      servers: [{ ...MAIN, maintenance: true }],
    });

    expect(
      screen.getByText("The server is under maintenance. Check back soon!"),
    ).toBeTruthy();
    expect(screen.queryByText("Server Online")).toBeNull();
    expect(screen.queryByText("8 slots", { exact: false })).toBeNull();
  });

  it("shows players loading instead of offline while the server list loads", () => {
    renderWith(<OnlinePlayers />, { serversLoading: true });

    expect(
      screen.getByRole("status", { name: "Loading players..." }),
    ).toBeTruthy();
    expect(screen.queryByText("Server Offline")).toBeNull();
  });

  it("says the status is unavailable when the main server is unknown", () => {
    renderWith(<OnlinePlayers />);

    expect(
      screen.getByText("We couldn't reach the server status right now."),
    ).toBeTruthy();
    expect(screen.queryByText("Server Offline")).toBeNull();
  });

  it("opens the admin player page when an admin clicks a card", async () => {
    const { user } = renderWith(
      <Routes>
        <Route path="/online" element={<OnlinePlayers />} />
        <Route path="/admin/players/:uuid" element={<p>Player page</p>} />
      </Routes>,
      { user: ADMIN, path: "/online", servers: [MAIN], players: [STEVE] },
    );

    await user.click(screen.getByRole("button", { name: /Steve/ }));

    expect(screen.getByText("Player page")).toBeTruthy();
  });

  it("does not make the cards clickable for a player", () => {
    renderWith(<OnlinePlayers />, {
      user: PLAYER,
      servers: [MAIN],
      players: [STEVE],
    });

    expect(screen.queryByRole("button", { name: /Steve/ })).toBeNull();
  });

  it("shows a loading state while players are fetched", () => {
    renderWith(
      <PlayerDataContext.Provider value={playerData({ loading: true })}>
        <OnlinePlayers />
      </PlayerDataContext.Provider>,
      { servers: [MAIN] },
    );

    expect(
      screen.getByRole("status", { name: "Loading players..." }),
    ).toBeTruthy();
  });

  it("retries a failed player load", async () => {
    const refresh = vi.fn(() => Promise.resolve());
    const { user } = renderWith(
      <PlayerDataContext.Provider
        value={playerData({ error: new Error("Socket closed"), refresh })}
      >
        <OnlinePlayers />
      </PlayerDataContext.Provider>,
      { servers: [MAIN] },
    );

    const section = screen.getByText("Socket closed").parentElement;
    await user.click(
      within(section as HTMLElement).getByRole("button", { name: "Retry" }),
    );

    expect(refresh).toHaveBeenCalledOnce();
  });
});
