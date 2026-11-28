import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ServerStatus } from "@createrington/shared/socket";
import {
  AdminPlayersProvider,
  useAdminPlayers,
  type AdminPlayersContextType,
} from "@/contexts/admin";
import type { OnlinePlayer } from "@/contexts/player-data";
import { renderWith } from "@/test/render";

const MAIN: ServerStatus = {
  serverId: 1,
  serverName: "Rails 'n Sails",
  serverSlug: "main",
  online: true,
  maintenance: false,
  scheduledMaintenance: null,
  playerCount: 1,
  maxPlayers: 50,
  lastUpdate: "2026-11-28T12:00:00.000Z",
};

const STEVE: OnlinePlayer = {
  uuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  username: "Steve",
  serverId: 1,
  sessionStart: new Date("2026-11-28T10:00:00.000Z"),
  sessionDuration: 7200,
};

let admin: AdminPlayersContextType | null = null;

function Probe({
  onRender,
}: {
  onRender: (value: AdminPlayersContextType) => void;
}) {
  const value = useAdminPlayers();
  onRender(value);
  return null;
}

function renderAdminPlayers(): AdminPlayersContextType {
  renderWith(
    <AdminPlayersProvider>
      <Probe onRender={(value) => (admin = value)} />
    </AdminPlayersProvider>,
    { servers: [MAIN], players: [STEVE] },
  );
  if (!admin) throw new Error("provider did not render");
  return admin;
}

describe("AdminPlayersProvider", () => {
  afterEach(() => {
    admin = null;
    vi.restoreAllMocks();
  });

  it("names servers, with a fallback for one it does not know", () => {
    const { getServerName } = renderAdminPlayers();

    expect(getServerName(1)).toBe("Rails 'n Sails");
    expect(getServerName(7)).toBe("Server 7");
  });

  it("says who is online and on which server", () => {
    const { isPlayerOnline, getPlayerServerId } = renderAdminPlayers();

    expect(isPlayerOnline(STEVE.uuid)).toBe(true);
    expect(getPlayerServerId(STEVE.uuid)).toBe(1);
    expect(isPlayerOnline("someone-else")).toBe(false);
    expect(getPlayerServerId("someone-else")).toBeNull();
  });

  it("refuses to be read outside its provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(() => renderHook(() => useAdminPlayers())).toThrow(
      "useAdminPlayers must be used within AdminPlayersProvider",
    );
  });
});
