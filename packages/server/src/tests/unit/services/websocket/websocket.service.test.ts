import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import { EventEmitter } from "node:events";

vi.mock("@/services/auth/jwt", () => ({ jwtService: { verify: vi.fn() } }));
vi.mock("@/services/websocket/data-provider", () => ({
  WebSocketDataProvider: class {},
}));

import { WebSocketService } from "@/services/websocket/websocket.service";
import { jwtService } from "@/services/auth/jwt";
import {
  MAX_INITIAL_MESSAGE_LIMIT,
  parseInitialDataRequest,
  parseSubscriptionRequest,
  rejectedSubscription,
  splitFrame,
} from "@/services/websocket/request-validation";
import { SocketEvent, SubscriptionType } from "@createrington/shared/socket";
import type { MessageCacheService } from "@/services/discord/message/cache";
import type { PlaytimeManagerService } from "@/services/playtime/playtime-manager.service";

type Handler = (...args: unknown[]) => void;

interface FakeSocket {
  id: string;
  data: Record<string, unknown>;
  handshake: {
    address: string;
    headers: Record<string, string>;
    auth: Record<string, unknown>;
  };
  on: ReturnType<typeof vi.fn>;
  join: ReturnType<typeof vi.fn>;
  leave: ReturnType<typeof vi.fn>;
  emit: ReturnType<typeof vi.fn>;
}

function connectFakeSocket(service: WebSocketService) {
  const io = (
    service as unknown as {
      io: { listeners(event: string): Handler[] };
    }
  ).io;
  const onConnection = io.listeners(SocketEvent.CONNECTION)[0];
  const handlers = new Map<string, Handler>();
  const socket: FakeSocket = {
    id: "fake-socket",
    data: {},
    handshake: { address: "127.0.0.1", headers: {}, auth: {} },
    on: vi.fn((event: string, handler: Handler) => {
      handlers.set(event, handler);
    }),
    join: vi.fn(async () => {}),
    leave: vi.fn(async () => {}),
    emit: vi.fn(),
  };
  onConnection(socket);
  const send = (event: SocketEvent, ...args: unknown[]) => {
    const handler = handlers.get(event);
    if (!handler) throw new Error(`no handler registered for ${event}`);
    handler(...args);
  };
  return { socket, send };
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setTimeout(resolve, 10));
}

describe("WebSocketService inbound event handling", () => {
  let service: WebSocketService;
  const unhandled = vi.fn();

  beforeEach(() => {
    unhandled.mockReset();
    process.on("unhandledRejection", unhandled);
    service = new WebSocketService(
      createServer(),
      {} as MessageCacheService,
      {} as PlaytimeManagerService,
    );
  });

  afterEach(() => {
    process.off("unhandledRejection", unhandled);
  });

  it.each([
    ["no payload", []],
    ["null payload", [null]],
    ["string payload", ["players"]],
    ["unknown type", [{ type: "nope" }]],
    ["string serverId", [{ type: "players", serverId: "1" }]],
    ["negative serverId", [{ type: "players", serverId: -1 }]],
  ])(
    "rejects a subscribe frame with %s without crashing",
    async (_label, args) => {
      const { socket, send } = connectFakeSocket(service);
      const ack = vi.fn();

      expect(() => send(SocketEvent.SUBSCRIBE, ...args, ack)).not.toThrow();
      await settle();

      expect(ack).toHaveBeenCalledTimes(1);
      expect(ack.mock.calls[0][0]).toMatchObject({
        success: false,
        error: "Invalid subscription request",
      });
      expect(socket.join).not.toHaveBeenCalled();
      expect(unhandled).not.toHaveBeenCalled();
    },
  );

  it("survives a subscribe frame whose ack is not a function", async () => {
    const { socket, send } = connectFakeSocket(service);

    expect(() =>
      send(SocketEvent.SUBSCRIBE, undefined, "not-a-fn"),
    ).not.toThrow();
    expect(() =>
      send(SocketEvent.SUBSCRIBE, { type: SubscriptionType.PLAYERS }, 42),
    ).not.toThrow();
    await settle();

    expect(socket.join).toHaveBeenCalledWith(SubscriptionType.PLAYERS);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("rejects a malformed unsubscribe frame without crashing", async () => {
    const { socket, send } = connectFakeSocket(service);
    const ack = vi.fn();

    expect(() => send(SocketEvent.UNSUBSCRIBE, ack)).not.toThrow();
    expect(() => send(SocketEvent.UNSUBSCRIBE, undefined, ack)).not.toThrow();
    await settle();

    expect(ack).toHaveBeenCalledTimes(2);
    expect(ack.mock.calls[0][0]).toMatchObject({ success: false });
    expect(ack.mock.calls[1][0]).toMatchObject({ success: false });
    expect(socket.leave).not.toHaveBeenCalled();
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("rejects a malformed initial data request with an error event and an empty ack", async () => {
    const { socket, send } = connectFakeSocket(service);
    const ack = vi.fn();

    expect(() =>
      send(SocketEvent.REQUEST_INITIAL_DATA, { serverId: "x" }, ack),
    ).not.toThrow();
    expect(() =>
      send(
        SocketEvent.REQUEST_INITIAL_DATA,
        { messageLimit: MAX_INITIAL_MESSAGE_LIMIT + 1 },
        ack,
      ),
    ).not.toThrow();
    await settle();

    expect(ack.mock.calls).toEqual([[null], [null]]);
    expect(socket.emit).toHaveBeenCalledTimes(2);
    expect(socket.emit.mock.calls[0][0]).toBe(SocketEvent.ERROR);
    expect(socket.emit.mock.calls[0][1]).toMatchObject({
      message: "Invalid initial data request",
    });
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("answers a payload-less initial data request with the default snapshot", async () => {
    const { socket, send } = connectFakeSocket(service);
    const snapshot = { servers: [], messages: {} };
    const getInitialData = vi.fn(() => snapshot);
    (service as unknown as { dataProvider: unknown }).dataProvider = {
      getInitialData,
      getServerInitialData: vi.fn(),
    };
    const ack = vi.fn();

    expect(() => send(SocketEvent.REQUEST_INITIAL_DATA, ack)).not.toThrow();
    await settle();

    expect(getInitialData).toHaveBeenCalledWith(true, 50);
    expect(ack).toHaveBeenCalledWith(snapshot);
    expect(socket.emit).not.toHaveBeenCalled();
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("still joins rooms and acks success for a valid subscribe", async () => {
    const { socket, send } = connectFakeSocket(service);
    const ack = vi.fn();

    send(
      SocketEvent.SUBSCRIBE,
      { type: SubscriptionType.PLAYERS, serverId: 1 },
      ack,
    );
    await settle();

    expect(socket.join).toHaveBeenCalledWith(`${SubscriptionType.PLAYERS}:1`);
    expect(ack).toHaveBeenCalledTimes(1);
    expect(ack.mock.calls[0][0]).toMatchObject({
      success: true,
      type: SubscriptionType.PLAYERS,
      serverId: 1,
    });
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("rejects a subscribe to a server that is not configured without joining rooms", async () => {
    const { socket, send } = connectFakeSocket(service);
    const ack = vi.fn();

    send(
      SocketEvent.SUBSCRIBE,
      { type: SubscriptionType.PLAYERS, serverId: 999 },
      ack,
    );
    await settle();

    expect(socket.join).not.toHaveBeenCalled();
    expect(ack).toHaveBeenCalledTimes(1);
    expect(ack.mock.calls[0][0]).toMatchObject({
      success: false,
      type: SubscriptionType.PLAYERS,
      error: "Unknown server",
    });
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("acks a rate-limited subscribe without touching the payload", async () => {
    const { send } = connectFakeSocket(service);
    const ack = vi.fn();

    for (let i = 0; i < 60; i += 1) {
      send(SocketEvent.SUBSCRIBE, { type: SubscriptionType.ALL }, vi.fn());
    }
    send(SocketEvent.SUBSCRIBE, undefined, ack);
    await settle();

    expect(ack).toHaveBeenCalledTimes(1);
    expect(ack.mock.calls[0][0]).toMatchObject({
      success: false,
      error: "Rate limited",
    });
    expect(unhandled).not.toHaveBeenCalled();
  });
});

describe("request-validation helpers", () => {
  it("parses the shapes the web client sends", () => {
    expect(parseSubscriptionRequest({ type: "all" })).toEqual({ type: "all" });
    expect(
      parseSubscriptionRequest({ type: "server:status", serverId: 2 }),
    ).toEqual({ type: "server:status", serverId: 2 });
    expect(parseInitialDataRequest(undefined)).toEqual({});
    expect(
      parseInitialDataRequest({
        serverId: 1,
        includeMessages: true,
        messageLimit: 100,
      }),
    ).toEqual({ serverId: 1, includeMessages: true, messageLimit: 100 });
  });

  it("rejects anything outside the contract", () => {
    expect(parseSubscriptionRequest(undefined)).toBeNull();
    expect(parseSubscriptionRequest({})).toBeNull();
    expect(parseSubscriptionRequest({ type: "all", serverId: 1.5 })).toBeNull();
    expect(parseInitialDataRequest({ messageLimit: 0 })).toBeNull();
    expect(parseInitialDataRequest({ includeMessages: "yes" })).toBeNull();
    expect(parseInitialDataRequest("x")).toBeNull();
  });

  it("only treats functions as acks and echoes a string type back on rejection", () => {
    const fn = () => {};
    const payload = { type: "all" };
    expect(splitFrame(undefined, undefined)).toEqual({ payload: undefined });
    expect(splitFrame(payload, "cb")).toEqual({ payload });
    expect(splitFrame(payload, fn)).toEqual({ payload, ack: fn });
    expect(splitFrame(fn, undefined)).toEqual({ payload: undefined, ack: fn });
    expect(splitFrame(fn, "cb")).toEqual({ payload: fn });
    expect(rejectedSubscription(undefined, "e")).toEqual({
      type: "",
      room: "",
      success: false,
      error: "e",
    });
    expect(rejectedSubscription({ type: "players" }, "e").type).toBe("players");
    expect(rejectedSubscription({ type: 5 }, "e").type).toBe("");
  });
});

describe("WebSocketService initial data failures", () => {
  it("answers the ack with null when the snapshot cannot be built", async () => {
    const service = new WebSocketService(
      createServer(),
      {} as MessageCacheService,
      {} as PlaytimeManagerService,
    );
    (service as unknown as { dataProvider: unknown }).dataProvider = {
      getInitialData: () => {
        throw new Error("status unavailable");
      },
    };
    const { socket, send } = connectFakeSocket(service);
    const ack = vi.fn();

    send(SocketEvent.REQUEST_INITIAL_DATA, {}, ack);
    await settle();

    expect(ack).toHaveBeenCalledWith(null);
    expect(socket.emit.mock.calls[0][0]).toBe(SocketEvent.ERROR);
  });
});

describe("WebSocketService server status broadcasts", () => {
  function connectedService(online: () => boolean) {
    const playtime = new EventEmitter();
    const service = new WebSocketService(
      createServer(),
      new EventEmitter() as unknown as MessageCacheService,
      {
        getAllServices: () => new Map([[1, playtime]]),
      } as unknown as PlaytimeManagerService,
    );
    const internals = service as unknown as {
      dataProvider: unknown;
      io: { to: (room: string) => { emit: (...args: unknown[]) => void } };
    };
    internals.dataProvider = {
      getServerStatus: () => ({
        serverSlug: "main",
        online: online(),
        maintenance: false,
        scheduledMaintenance: null,
        playerCount: 0,
        maxPlayers: 20,
      }),
    };
    const statuses: boolean[] = [];
    internals.io.to = (room: string) => ({
      emit: (event: unknown, payload: unknown) => {
        if (
          event === SocketEvent.UPDATE_SERVER_STATUS &&
          room === `${SubscriptionType.SERVER_STATUS}:1`
        ) {
          statuses.push((payload as { online: boolean }).online);
        }
      },
    });
    service.initialize();
    return { playtime, statuses };
  }

  const leave = {
    uuid: "11111111-2222-3333-4444-555555555555",
    username: "steve",
    serverId: 1,
    sessionStart: new Date("2026-11-25T10:00:00Z"),
    secondsPlayed: 60,
  };

  it("tells clients when the watchdog marks a server offline or back online", () => {
    const { playtime, statuses } = connectedService(() => true);

    playtime.emit("serverOffline");
    playtime.emit("serverOnline");

    expect(statuses).toEqual([false, true]);
  });

  it("reports a leave on an offline server as offline", () => {
    const { playtime, statuses } = connectedService(() => false);

    playtime.emit("sessionEnd", leave);

    expect(statuses).toEqual([false]);
  });
});

describe("WebSocketService per-IP connection cap", () => {
  type Middleware = (socket: unknown, next: (error?: Error) => void) => void;

  function handshakeGate(service: WebSocketService): Middleware {
    return (service as unknown as { io: { sockets: { _fns: Middleware[] } } })
      .io.sockets._fns[0];
  }

  function handshake(gate: Middleware) {
    const conn = new EventEmitter();
    const socket = {
      data: {},
      conn,
      handshake: {
        address: "203.0.113.7",
        headers: {},
        auth: { token: "eyJhbGciOiJIUzI1NiJ9.e30.bogus" },
      },
    };
    const result = new Promise<Error | undefined>((resolve) => {
      gate(socket, resolve);
    });
    return { conn, result };
  }

  beforeEach(() => {
    vi.mocked(jwtService.verify).mockImplementation(
      () =>
        new Promise((_resolve, reject) =>
          setTimeout(() => reject(new Error("bad signature")), 5),
        ),
    );
  });

  it("admits at most 20 of 30 concurrent handshakes with a bad token from one IP", async () => {
    const gate = handshakeGate(
      new WebSocketService(
        createServer(),
        {} as MessageCacheService,
        {} as PlaytimeManagerService,
      ),
    );

    const results = await Promise.all(
      Array.from({ length: 30 }, () => handshake(gate).result),
    );

    expect(results.filter((error) => error === undefined)).toHaveLength(20);
    expect(results.filter((error) => error !== undefined)).toHaveLength(10);
  });

  it("frees the slot when a connection closes", async () => {
    const gate = handshakeGate(
      new WebSocketService(
        createServer(),
        {} as MessageCacheService,
        {} as PlaytimeManagerService,
      ),
    );
    const open = Array.from({ length: 20 }, () => handshake(gate));
    await Promise.all(open.map(({ result }) => result));

    expect(await handshake(gate).result).toBeInstanceOf(Error);

    open[0].conn.emit("close");

    expect(await handshake(gate).result).toBeUndefined();
  });
});

describe("WebSocketService handshake path", () => {
  let httpServer: ReturnType<typeof createServer>;
  let service: WebSocketService;
  let port: number;

  beforeEach(async () => {
    httpServer = createServer();
    service = new WebSocketService(
      httpServer,
      {} as MessageCacheService,
      {} as PlaytimeManagerService,
    );
    httpServer.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => httpServer.once("listening", resolve));
    port = (httpServer.address() as AddressInfo).port;
  });

  afterEach(async () => {
    await service.shutdown();
  });

  function rawGet(path: string): Promise<number> {
    return new Promise((resolve, reject) => {
      const req = request({ host: "127.0.0.1", port, path }, (res) => {
        res.resume();
        res.on("end", () => resolve(res.statusCode ?? 0));
      });
      req.on("error", reject);
      req.end();
    });
  }

  it("opens a polling session on the plain path", async () => {
    expect(await rawGet("/socket.io/?EIO=4&transport=polling")).toBe(200);
  });

  it.each([
    "/socket.io/../api/launcher/auth/?EIO=4&transport=polling",
    "/socket.io/%2e%2e/api/launcher/auth/?EIO=4&transport=polling",
  ])("refuses a handshake on %s", async (path) => {
    expect(await rawGet(path)).not.toBe(200);
  });
});
