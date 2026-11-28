import { vi } from "vitest";
import type {
  InitialDataPayload,
  ServerInitialDataPayload,
} from "@createrington/shared/socket";
import type {
  ConnectionState,
  WebSocketContextType,
} from "@/contexts/websocket/types";

export interface FakeSocketOptions {
  connectionState?: ConnectionState;
  snapshot?: InitialDataPayload | null;
  initialData?: InitialDataPayload | ServerInitialDataPayload | null;
}

export interface FakeSocket {
  context: WebSocketContextType;
  emit: (event: string, data: unknown) => void;
  listeners: (event: string) => number;
}

export function fakeSocket({
  connectionState = "connected",
  snapshot = null,
  initialData = null,
}: FakeSocketOptions = {}): FakeSocket {
  const listeners = new Map<string, Set<(data: unknown) => void>>();

  const context: WebSocketContextType = {
    connectionState,
    isConnected: connectionState === "connected",
    on: (event, callback) => {
      const set = listeners.get(event) ?? new Set();
      set.add(callback);
      listeners.set(event, set);
      return () => void set.delete(callback);
    },
    subscribe: vi.fn(() => Promise.resolve({ success: true })),
    unsubscribe: vi.fn(() => Promise.resolve({ success: true })),
    requestInitialData: vi.fn(() => Promise.resolve(initialData)),
    requestSnapshot: vi.fn(() => Promise.resolve(snapshot)),
  };

  return {
    context,
    emit: (event, data) =>
      listeners.get(event)?.forEach((callback) => callback(data)),
    listeners: (event) => listeners.get(event)?.size ?? 0,
  };
}
