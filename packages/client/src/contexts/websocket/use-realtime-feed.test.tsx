import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  SocketEvent,
  SubscriptionType,
  type InitialDataPayload,
} from "@createrington/shared/socket";
import { useRealtimeFeed } from "@/contexts/websocket";
import { renderHookWith } from "@/test/render";
import { fakeSocket } from "@/test/socket";

const SNAPSHOT: InitialDataPayload = {
  servers: [],
  players: [],
  messages: {},
  timestamp: "2026-11-28T12:00:00.000Z",
};

function feed(socket = fakeSocket({ snapshot: SNAPSHOT })) {
  const onSnapshot = vi.fn();
  const onUpdate = vi.fn();
  const rendered = renderHookWith(
    () =>
      useRealtimeFeed({
        type: SubscriptionType.PLAYERS,
        event: SocketEvent.UPDATE_PLAYERS,
        onSnapshot,
        onUpdate,
      }),
    { socket },
  );
  return { ...rendered, onSnapshot, onUpdate };
}

describe("useRealtimeFeed", () => {
  it("waits for the connection before loading anything", () => {
    const socket = fakeSocket({ connectionState: "connecting" });

    const { result } = feed(socket);

    expect(result.current.loading).toBe(true);
    expect(socket.context.requestSnapshot).not.toHaveBeenCalled();
    expect(socket.context.subscribe).not.toHaveBeenCalled();
  });

  it("loads the snapshot and subscribes once connected", async () => {
    const { result, socket, onSnapshot } = feed();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(onSnapshot).toHaveBeenCalledWith(SNAPSHOT);
    expect(socket.context.subscribe).toHaveBeenCalledWith(
      SubscriptionType.PLAYERS,
    );
    expect(result.current.error).toBeNull();
  });

  it("passes every update on the event through", () => {
    const { socket, onUpdate } = feed();
    const update = { type: "join", serverId: 1 };

    act(() => socket.emit(SocketEvent.UPDATE_PLAYERS, update));

    expect(onUpdate).toHaveBeenCalledWith(update);
  });

  it("reports an unanswered snapshot as unavailable live data", async () => {
    const { result, onSnapshot } = feed(fakeSocket({ snapshot: null }));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error?.message).toBe("Live data unavailable");
    expect(onSnapshot).not.toHaveBeenCalled();
  });

  it("stops loading with an error when the socket cannot connect", () => {
    for (const connectionState of ["error", "reconnecting"] as const) {
      const { result, unmount } = feed(fakeSocket({ connectionState }));

      expect(result.current.loading).toBe(false);
      expect(result.current.error?.message).toBe("Live data unavailable");
      unmount();
    }
  });

  it("keeps loading while the first connection attempt is still running", () => {
    const { result } = feed(fakeSocket({ connectionState: "connecting" }));

    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it("reports a failed snapshot as an error", async () => {
    const socket = fakeSocket();
    socket.context.requestSnapshot = vi.fn(() =>
      Promise.reject(new Error("socket closed")),
    );

    const { result } = feed(socket);

    await waitFor(() =>
      expect(result.current.error?.message).toBe("socket closed"),
    );
    expect(result.current.loading).toBe(false);
  });

  it("names a failure that is not an Error", async () => {
    const socket = fakeSocket();
    socket.context.requestSnapshot = vi.fn().mockRejectedValue("nope");

    const { result } = feed(socket);

    await waitFor(() =>
      expect(result.current.error?.message).toBe(
        "Failed to load realtime data",
      ),
    );
  });

  it("asks for a fresh snapshot on refresh", async () => {
    const { result, socket, onSnapshot } = feed();
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.refresh());

    expect(socket.context.requestSnapshot).toHaveBeenLastCalledWith(true);
    expect(onSnapshot).toHaveBeenCalledTimes(2);
    expect(result.current.loading).toBe(false);
  });

  it("reports a failed refresh", async () => {
    const { result, socket } = feed();
    await waitFor(() => expect(result.current.loading).toBe(false));
    vi.mocked(socket.context.requestSnapshot).mockRejectedValueOnce(
      new Error("timed out"),
    );

    await act(() => result.current.refresh());

    expect(result.current.error?.message).toBe("timed out");
    expect(result.current.loading).toBe(false);
  });

  it("unsubscribes and stops listening when unmounted", async () => {
    const { result, socket, unmount } = feed();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(socket.listeners(SocketEvent.UPDATE_PLAYERS)).toBe(1);

    unmount();

    expect(socket.listeners(SocketEvent.UPDATE_PLAYERS)).toBe(0);
    expect(socket.context.unsubscribe).toHaveBeenCalledWith(
      SubscriptionType.PLAYERS,
    );
  });
});
