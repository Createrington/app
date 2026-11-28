import { describe, expect, it } from "vitest";
import type { ServerStatus } from "@createrington/shared/socket";
import { useLiveServerState } from "@/contexts/server-data/use-live-server-state";
import { renderHookWith } from "@/test/render";

const LIVE: ServerStatus = {
  serverId: 1,
  serverName: "Rails 'n Sails",
  serverSlug: "main",
  online: true,
  maintenance: true,
  scheduledMaintenance: null,
  playerCount: 31,
  maxPlayers: 50,
  lastUpdate: "2026-11-28T12:00:00.000Z",
};

const STORED = {
  serverId: 1,
  status: "offline",
  maintenance: false,
  playerCount: 0,
} as const;

describe("useLiveServerState", () => {
  it("prefers the live socket status over the loaded record", () => {
    const { result } = renderHookWith(() => useLiveServerState(STORED), {
      servers: [LIVE],
    });

    expect(result.current).toEqual({
      online: true,
      maintenance: true,
      playerCount: 31,
      presence: "maintenance",
    });
  });

  it("falls back to the loaded record until the socket reports the server", () => {
    const { result } = renderHookWith(() =>
      useLiveServerState({ ...STORED, status: "online", playerCount: 4 }),
    );

    expect(result.current).toEqual({
      online: true,
      maintenance: false,
      playerCount: 4,
      presence: "online",
    });
  });

  it("is offline when neither says it is up", () => {
    const { result } = renderHookWith(() => useLiveServerState(STORED), {
      servers: [{ ...LIVE, serverId: 2 }],
    });

    expect(result.current.presence).toBe("offline");
  });
});
