import type { ReactElement, ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { cleanup, configure, render, renderHook } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";

import type { ServerStatus } from "@createrington/shared/socket";
import { queryClient } from "@/lib/trpc";
import { setAccessToken } from "@/services/auth/token-manager";
import { AuthContext } from "@/contexts/auth/context";
import type { AuthContextType, User } from "@/contexts/auth/types";
import { WebSocketContext } from "@/contexts/websocket/context";
import { ServerDataContext } from "@/contexts/server-data/context";
import type { ServerDataContextType } from "@/contexts/server-data/types";
import { PlayerDataContext } from "@/contexts/player-data/context";
import type {
  OnlinePlayer,
  PlayerDataContextType,
} from "@/contexts/player-data/types";
import { Toaster } from "sonner";
import { mockBackend, resetBackend, type Answers } from "./backend";
import { fakeSocket, type FakeSocket } from "./socket";

const WAIT_MS = 5_000;

configure({ asyncUtilTimeout: WAIT_MS });

queryClient.setDefaultOptions({
  ...queryClient.getDefaultOptions(),
  queries: { ...queryClient.getDefaultOptions().queries, retry: false },
});

function nextTask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

afterEach(async () => {
  await nextTask();
  cleanup();
  await nextTask();
  queryClient.clear();
  setAccessToken(null);
  const unanswered = resetBackend();
  if (unanswered.length > 0) {
    throw new Error(
      `The test left requests without an answer: ${[...new Set(unanswered)].join(", ")}`,
    );
  }
});

export const PLAYER: User = {
  discordId: "100000000000000001",
  username: "steve",
  role: "user",
  isAdmin: false,
  minecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  minecraftUsername: "Steve",
};

export const ADMIN: User = {
  ...PLAYER,
  discordId: "100000000000000002",
  username: "alex",
  role: "admin",
  isAdmin: true,
  minecraftUuid: "ec561538-f3fd-461d-aff5-086b22154bce",
  minecraftUsername: "Alex",
};

export interface RenderOptions {
  answers?: Answers;
  user?: User | null;
  path?: string;
  route?: string;
  socket?: FakeSocket;
  servers?: ServerStatus[];
  serversLoading?: boolean;
  serversError?: Error;
  players?: OnlinePlayer[];
}

function authOf(user: User | null): AuthContextType {
  return {
    user,
    loading: false,
    login: vi.fn(() => Promise.resolve()),
    logout: vi.fn(() => Promise.resolve()),
    logoutAll: vi.fn(() => Promise.resolve()),
  };
}

function serverDataOf(
  servers: ServerStatus[],
  loading: boolean,
  error: Error | null,
): ServerDataContextType {
  const online = servers.filter((server) => server.online);
  return {
    servers,
    loading,
    error,
    stats: {
      total: servers.length,
      online: online.length,
      totalPlayers: online.reduce((sum, server) => sum + server.playerCount, 0),
      totalCapacity: online.reduce((sum, server) => sum + server.maxPlayers, 0),
    },
    getServer: (serverId) =>
      servers.find((server) => server.serverId === serverId),
  };
}

function playerDataOf(players: OnlinePlayer[]): PlayerDataContextType {
  return {
    players,
    loading: false,
    error: null,
    getServerPlayers: (serverId) =>
      players.filter((player) => player.serverId === serverId),
    isPlayerOnline: (uuid) => players.some((player) => player.uuid === uuid),
    refresh: () => Promise.resolve(),
  };
}

function wrapperOf(options: RenderOptions) {
  const backend = mockBackend(options.answers);
  const socket = options.socket ?? fakeSocket();
  const auth = authOf(options.user ?? null);
  const path = options.path ?? "/";

  function Providers({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={auth}>
          <WebSocketContext.Provider value={socket.context}>
            <ServerDataContext.Provider
              value={serverDataOf(
                options.servers ?? [],
                options.serversLoading ?? false,
                options.serversError ?? null,
              )}
            >
              <PlayerDataContext.Provider
                value={playerDataOf(options.players ?? [])}
              >
                <Toaster />
                <MemoryRouter initialEntries={[path]}>
                  {options.route ? (
                    <Routes>
                      <Route path={options.route} element={children} />
                      <Route path="*" element={null} />
                    </Routes>
                  ) : (
                    children
                  )}
                </MemoryRouter>
              </PlayerDataContext.Provider>
            </ServerDataContext.Provider>
          </WebSocketContext.Provider>
        </AuthContext.Provider>
      </QueryClientProvider>
    );
  }

  return { Providers, rendered: { backend, socket, auth } };
}

export function renderWith(ui: ReactElement, options: RenderOptions = {}) {
  const { Providers, rendered } = wrapperOf(options);
  const user = userEvent.setup({ delay: null });
  return { ...render(ui, { wrapper: Providers }), ...rendered, user };
}

export function renderHookWith<Result>(
  hook: () => Result,
  options: RenderOptions = {},
) {
  const { Providers, rendered } = wrapperOf(options);
  return { ...renderHook(hook, { wrapper: Providers }), ...rendered };
}
