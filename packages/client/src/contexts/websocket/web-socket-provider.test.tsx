import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SocketEvent,
  SubscriptionType,
  type InitialDataPayload,
} from "@createrington/shared/socket";
import { AuthContext } from "@/contexts/auth/context";
import type { AuthContextType, User } from "@/contexts/auth/types";
import { useWebSocket, WebSocketProvider } from "@/contexts/websocket";
import type { WebSocketContextType } from "@/contexts/websocket/types";
import { setAccessToken } from "@/services/auth/token-manager";
import { ADMIN, PLAYER, renderWith } from "@/test/render";

type Handler = (...args: unknown[]) => void;
type Ack = (...args: unknown[]) => void;

class Emitter {
  private readonly handlers = new Map<string, Set<Handler>>();

  on(event: string, handler: Handler) {
    const set = this.handlers.get(event) ?? new Set();
    set.add(handler);
    this.handlers.set(event, set);
    return this;
  }

  off(event: string, handler: Handler) {
    this.handlers.get(event)?.delete(handler);
    return this;
  }

  fire(event: string, ...args: unknown[]) {
    this.handlers.get(event)?.forEach((handler) => handler(...args));
  }

  count(event: string) {
    return this.handlers.get(event)?.size ?? 0;
  }
}

class FakeManager extends Emitter {
  reconnectionDelayMax() {
    return 30_000;
  }
}

class FakeIoSocket extends Emitter {
  connected = false;
  active = false;
  io = new FakeManager();
  options: {
    auth: (cb: (data: object) => void) => void;
    transports?: string[];
    tryAllTransports?: boolean;
  } | null = null;
  answer: (event: string, payload: unknown, ack: Ack) => void = () => undefined;
  timedAnswer: (event: string, payload: unknown, ack: Ack) => void = () =>
    undefined;
  emits: { event: string; payload: unknown }[] = [];

  connect = vi.fn(() => {
    this.active = true;
    return this;
  });

  disconnect = vi.fn(() => {
    this.active = false;
    this.connected = false;
    return this;
  });

  emit(event: string, payload: unknown, ack: Ack) {
    this.emits.push({ event, payload });
    this.answer(event, payload, ack);
    return this;
  }

  timeout() {
    return {
      emit: (event: string, payload: unknown, ack: Ack) => {
        this.emits.push({ event, payload });
        this.timedAnswer(event, payload, ack);
      },
    };
  }

  goOnline() {
    this.connected = true;
    this.active = true;
    act(() => this.fire("connect"));
  }
}

const io = vi.hoisted((): { socket: FakeIoSocket | null } => ({
  socket: null,
}));

vi.mock("socket.io-client", () => ({
  io: (_url: string, options: FakeIoSocket["options"]) => {
    const socket = new FakeIoSocket();
    socket.options = options;
    io.socket = socket;
    return socket;
  },
}));

const SNAPSHOT: InitialDataPayload = {
  servers: [],
  players: [],
  messages: {},
  timestamp: "2026-11-28T12:00:00.000Z",
};

let ws: WebSocketContextType;

function Probe({
  onRender,
}: {
  onRender: (value: WebSocketContextType) => void;
}) {
  const value = useWebSocket();
  onRender(value);
  return <p>Socket {value.connectionState}</p>;
}

function authOf(user: User | null, loading = false): AuthContextType {
  return {
    user,
    loading,
    login: vi.fn(),
    logout: vi.fn(),
    logoutAll: vi.fn(),
  };
}

function tree(auth: AuthContextType) {
  return (
    <AuthContext.Provider value={auth}>
      <WebSocketProvider>
        <Probe onRender={(value) => (ws = value)} />
      </WebSocketProvider>
    </AuthContext.Provider>
  );
}

function renderSocket(auth = authOf(PLAYER)) {
  const rendered = renderWith(tree(auth));
  return { ...rendered, socket: io.socket as FakeIoSocket };
}

describe("WebSocketProvider", () => {
  afterEach(() => {
    vi.useRealTimers();
    io.socket = null;
  });

  it("waits for auth to settle before connecting", () => {
    const { socket, rerender } = renderSocket(authOf(null, true));
    expect(socket.connect).not.toHaveBeenCalled();
    expect(screen.getByText("Socket connecting")).toBeTruthy();

    rerender(tree(authOf(null)));

    expect(socket.connect).toHaveBeenCalledTimes(1);
  });

  it("falls back to long-polling when websockets cannot connect", () => {
    const { socket } = renderSocket();

    expect(socket.options).toMatchObject({
      transports: ["websocket", "polling"],
      tryAllTransports: true,
    });
  });

  it("sends the current access token when it connects", () => {
    const { socket } = renderSocket();
    const auth = vi.fn();

    setAccessToken("current-token");
    socket.options?.auth(auth);
    setAccessToken(null);
    socket.options?.auth(auth);

    expect(auth).toHaveBeenNthCalledWith(1, { token: "current-token" });
    expect(auth).toHaveBeenNthCalledWith(2, {});
  });

  it("tracks the connection through drops and reconnect attempts", () => {
    const { socket } = renderSocket();

    socket.goOnline();
    expect(screen.getByText("Socket connected")).toBeTruthy();
    expect(ws.isConnected).toBe(true);

    socket.connected = false;
    act(() => socket.fire("disconnect", "transport close"));
    expect(screen.getByText("Socket reconnecting")).toBeTruthy();

    act(() => socket.io.fire("reconnect_attempt"));
    expect(screen.getByText("Socket reconnecting")).toBeTruthy();

    socket.active = false;
    act(() => socket.fire("disconnect", "io server disconnect"));
    expect(screen.getByText("Socket disconnected")).toBeTruthy();
  });

  it("keeps reconnecting quietly while socket.io retries a failed connect", () => {
    const { socket } = renderSocket();

    act(() => socket.fire("connect_error", new Error("timeout")));

    expect(screen.getByText("Socket reconnecting")).toBeTruthy();
  });

  it("tries again after the longest backoff when the server refuses the connection", () => {
    vi.useFakeTimers();
    const { socket } = renderSocket();
    socket.active = false;

    act(() => socket.fire("connect_error", new Error("unauthorized")));
    expect(screen.getByText("Socket error")).toBeTruthy();
    expect(socket.connect).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(29_999);
    });
    expect(socket.connect).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(socket.connect).toHaveBeenCalledTimes(2);
  });

  it("reconnects when a different player signs in, but not on a plain re-render", () => {
    const { socket, rerender } = renderSocket(authOf(PLAYER));

    rerender(tree(authOf(PLAYER)));
    expect(socket.disconnect).not.toHaveBeenCalled();

    rerender(tree(authOf(ADMIN)));
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    expect(socket.connect).toHaveBeenCalledTimes(2);

    rerender(tree(authOf(null)));
    expect(socket.disconnect).toHaveBeenCalledTimes(2);
  });

  it("retries at once when the network comes back while it is still trying", () => {
    const { socket } = renderSocket();

    fireEvent(window, new Event("online"));
    expect(socket.disconnect).toHaveBeenCalledTimes(1);

    socket.goOnline();
    fireEvent(window, new Event("online"));
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
  });

  it("disconnects when unmounted", () => {
    const { socket, unmount } = renderSocket();

    unmount();

    expect(socket.disconnect).toHaveBeenCalled();
  });

  it("refuses to subscribe while offline", async () => {
    renderSocket();

    await expect(ws.subscribe(SubscriptionType.PLAYERS)).resolves.toEqual({
      success: false,
      error: "Not connected",
    });
    await expect(ws.unsubscribe(SubscriptionType.PLAYERS)).resolves.toEqual({
      success: false,
      error: "Not connected",
    });
  });

  it("subscribes and unsubscribes with the server's answer", async () => {
    const { socket } = renderSocket();
    socket.goOnline();
    socket.answer = (event, _payload, ack) =>
      ack(
        event === SocketEvent.SUBSCRIBE
          ? { success: true }
          : { success: false, error: "Unknown subscription" },
      );

    await expect(
      ws.subscribe(SubscriptionType.SERVER_STATUS, 2),
    ).resolves.toEqual({ success: true });
    await expect(
      ws.unsubscribe(SubscriptionType.SERVER_STATUS, 2),
    ).resolves.toEqual({ success: false, error: "Unknown subscription" });
    expect(socket.emits).toEqual([
      {
        event: SocketEvent.SUBSCRIBE,
        payload: { type: SubscriptionType.SERVER_STATUS, serverId: 2 },
      },
      {
        event: SocketEvent.UNSUBSCRIBE,
        payload: { type: SubscriptionType.SERVER_STATUS, serverId: 2 },
      },
    ]);
  });

  it("passes server events to listeners until they unsubscribe", () => {
    const { socket } = renderSocket();
    const listener = vi.fn();

    const off = ws.on(SocketEvent.UPDATE_PLAYERS, listener);
    socket.fire(SocketEvent.UPDATE_PLAYERS, { type: "join" });
    off();
    socket.fire(SocketEvent.UPDATE_PLAYERS, { type: "leave" });

    expect(listener).toHaveBeenCalledExactlyOnceWith({ type: "join" });
    expect(socket.count(SocketEvent.UPDATE_PLAYERS)).toBe(0);
  });

  it("asks for initial data with messages by default and gives null on a timeout", async () => {
    const { socket } = renderSocket();
    expect(await ws.requestInitialData()).toBeNull();

    socket.goOnline();
    socket.timedAnswer = (_event, _payload, ack) =>
      ack(new Error("timeout"), null);
    expect(await ws.requestInitialData(3)).toBeNull();

    socket.timedAnswer = (_event, _payload, ack) => ack(null, SNAPSHOT);
    expect(await ws.requestInitialData(3, { messageLimit: 10 })).toEqual(
      SNAPSHOT,
    );
    expect(socket.emits.map((emit) => emit.payload)).toEqual([
      { serverId: 3, includeMessages: true, messageLimit: 50 },
      { serverId: 3, includeMessages: true, messageLimit: 10 },
    ]);
  });

  it("shares one snapshot between callers and asks again only when told to", async () => {
    const { socket } = renderSocket();
    socket.goOnline();
    socket.timedAnswer = (_event, _payload, ack) => ack(null, SNAPSHOT);

    const [first, second] = await Promise.all([
      ws.requestSnapshot(),
      ws.requestSnapshot(),
    ]);
    expect(first).toEqual(SNAPSHOT);
    expect(second).toBe(first);
    expect(socket.emits).toHaveLength(1);
    expect(socket.emits[0]?.payload).toEqual({
      serverId: undefined,
      includeMessages: false,
      messageLimit: 50,
    });

    await ws.requestSnapshot();
    expect(socket.emits).toHaveLength(1);

    await ws.requestSnapshot(true);
    expect(socket.emits).toHaveLength(2);
  });

  it("asks for a new snapshot after a failed one or a reconnect", async () => {
    const { socket } = renderSocket();
    socket.goOnline();
    socket.timedAnswer = (_event, _payload, ack) =>
      ack(new Error("timeout"), null);

    expect(await ws.requestSnapshot()).toBeNull();
    socket.timedAnswer = (_event, _payload, ack) => ack(null, SNAPSHOT);
    expect(await ws.requestSnapshot()).toEqual(SNAPSHOT);
    expect(socket.emits).toHaveLength(2);

    act(() => socket.fire("disconnect", "transport close"));
    socket.goOnline();
    await ws.requestSnapshot();
    expect(socket.emits).toHaveLength(3);
  });

  it("treats a per-server payload as no snapshot", async () => {
    const { socket } = renderSocket();
    socket.goOnline();
    socket.timedAnswer = (_event, _payload, ack) =>
      ack(null, { serverId: 1, players: [], messages: [] });

    expect(await ws.requestSnapshot()).toBeNull();
  });
});
