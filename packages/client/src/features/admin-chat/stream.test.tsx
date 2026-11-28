import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  ChatActionRecord,
  ChatMessage,
} from "@createrington/shared/admin-chat";
import { keepStreamOpen, runStream } from "@/features/admin-chat/stream";
import { fails, mockBackend, resetBackend } from "@/test/backend";

const STREAM = "GET /api/claude-chat/stream";

const REPLY: ChatMessage = {
  id: 7,
  role: "assistant",
  content: "Steve was last seen yesterday.",
  createdAt: "2026-11-28T12:00:00.000Z",
};

const NAVIGATE_RECORD: ChatActionRecord = {
  id: 3,
  sessionId: 5,
  chatMessageId: 7,
  type: "navigate",
  payload: { type: "navigate", path: "/admin/players" },
  createdAt: "2026-11-28T12:00:01.000Z",
};

function frame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function streamOf(...chunks: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    }),
    { headers: { "content-type": "text/event-stream" } },
  );
}

function handlers() {
  return {
    onMessage: vi.fn(),
    onAction: vi.fn(),
    onSessionEnded: vi.fn(),
    onOpen: vi.fn(),
  };
}

afterEach(() => {
  vi.useRealTimers();
  const unanswered = resetBackend();
  if (unanswered.length > 0) {
    throw new Error(`Unanswered requests: ${unanswered.join(", ")}`);
  }
});

describe("runStream", () => {
  it("asks for the stream of the given session", async () => {
    const backend = mockBackend({ [STREAM]: () => streamOf() });

    await runStream(5, handlers(), new AbortController().signal);

    const [params] = backend.inputsOf(STREAM) as URLSearchParams[];
    expect(params.get("sessionId")).toBe("5");
  });

  it("hands over every message, action and the end of the session in order", async () => {
    mockBackend({
      [STREAM]: () =>
        streamOf(
          frame("message", REPLY),
          frame("action", { action: NAVIGATE_RECORD }),
          frame("session_ended", {}),
        ),
    });
    const on = handlers();

    await runStream(5, on, new AbortController().signal);

    expect(on.onOpen).toHaveBeenCalledTimes(1);
    expect(on.onMessage).toHaveBeenCalledWith(REPLY);
    expect(on.onAction).toHaveBeenCalledWith(NAVIGATE_RECORD);
    expect(on.onSessionEnded).toHaveBeenCalledTimes(1);
  });

  it("puts a frame back together when it arrives in pieces", async () => {
    const whole = frame("message", REPLY);
    mockBackend({
      [STREAM]: () =>
        streamOf(whole.slice(0, 10), whole.slice(10, 30), whole.slice(30)),
    });
    const on = handlers();

    await runStream(5, on, new AbortController().signal);

    expect(on.onMessage).toHaveBeenCalledWith(REPLY);
  });

  it("reads frames that end their lines with a carriage return", async () => {
    mockBackend({
      [STREAM]: () =>
        streamOf(`event: message\r\ndata: ${JSON.stringify(REPLY)}\r\n\r\n`),
    });
    const on = handlers();

    await runStream(5, on, new AbortController().signal);

    expect(on.onMessage).toHaveBeenCalledWith(REPLY);
  });

  it("treats a frame without an event name as a message and skips keep-alive comments", async () => {
    mockBackend({
      [STREAM]: () =>
        streamOf(": ping\n\n", `data: ${JSON.stringify(REPLY)}\n\n`),
    });
    const on = handlers();

    await runStream(5, on, new AbortController().signal);

    expect(on.onMessage).toHaveBeenCalledTimes(1);
    expect(on.onMessage).toHaveBeenCalledWith(REPLY);
  });

  it("joins a message that is split over several data lines", async () => {
    const json = JSON.stringify(REPLY, null, 2).split("\n");
    mockBackend({
      [STREAM]: () =>
        streamOf(
          `event: message\n${json.map((line) => `data: ${line}`).join("\n")}\n\n`,
        ),
    });
    const on = handlers();

    await runStream(5, on, new AbortController().signal);

    expect(on.onMessage).toHaveBeenCalledWith(REPLY);
  });

  it("drops broken frames, unknown events and actions it cannot use, and keeps reading", async () => {
    mockBackend({
      [STREAM]: () =>
        streamOf(
          "event: message\ndata: {not json\n\n",
          frame("typing", { who: "assistant" }),
          frame("action", {
            action: { ...NAVIGATE_RECORD, payload: { type: "explode" } },
          }),
          frame("action", {}),
          frame("message", REPLY),
        ),
    });
    const on = handlers();

    await runStream(5, on, new AbortController().signal);

    expect(on.onAction).not.toHaveBeenCalled();
    expect(on.onMessage).toHaveBeenCalledTimes(1);
    expect(on.onMessage).toHaveBeenCalledWith(REPLY);
  });

  it("fails when the server refuses the stream", async () => {
    mockBackend({ [STREAM]: fails("FORBIDDEN") });
    const on = handlers();

    await expect(
      runStream(5, on, new AbortController().signal),
    ).rejects.toThrow();
    expect(on.onOpen).not.toHaveBeenCalled();
  });
});

describe("keepStreamOpen", () => {
  function liveHandlers() {
    return {
      onMessage: vi.fn(),
      onAction: vi.fn(),
      onSessionEnded: vi.fn(),
      onReconnect: vi.fn(),
      onLost: vi.fn(),
    };
  }

  it("stops once the session has ended", async () => {
    const backend = mockBackend({
      [STREAM]: () => streamOf(frame("session_ended", {})),
    });
    const on = liveHandlers();

    await keepStreamOpen(5, on, new AbortController().signal);

    expect(on.onSessionEnded).toHaveBeenCalledTimes(1);
    expect(backend.inputsOf(STREAM)).toHaveLength(1);
    expect(on.onReconnect).not.toHaveBeenCalled();
  });

  it("gives up at once and reports the connection lost when the server refuses it", async () => {
    const backend = mockBackend({ [STREAM]: fails("NOT_FOUND") });
    const on = liveHandlers();

    await keepStreamOpen(5, on, new AbortController().signal);

    expect(on.onLost).toHaveBeenCalledTimes(1);
    expect(backend.inputsOf(STREAM)).toHaveLength(1);
  });

  it("reconnects after the stream drops and asks for a catch-up", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let opened = 0;
    const backend = mockBackend({
      [STREAM]: () => {
        opened++;
        return opened === 1
          ? streamOf(frame("message", REPLY))
          : streamOf(frame("session_ended", {}));
      },
    });
    const on = liveHandlers();

    const running = keepStreamOpen(5, on, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(1_000);
    await running;

    expect(backend.inputsOf(STREAM)).toHaveLength(2);
    expect(on.onReconnect).toHaveBeenCalledTimes(1);
    expect(on.onMessage).toHaveBeenCalledWith(REPLY);
    expect(on.onLost).not.toHaveBeenCalled();
  });

  it("keeps retrying a busy server and only reports the connection lost on the third failure", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let attempts = 0;
    const backend = mockBackend({
      [STREAM]: () => {
        attempts++;
        return attempts <= 4
          ? fails("TOO_MANY_REQUESTS")
          : streamOf(frame("session_ended", {}));
      },
    });
    const on = liveHandlers();

    const running = keepStreamOpen(5, on, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(on.onLost).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(4_000);
    await vi.advanceTimersByTimeAsync(8_000);
    await running;

    expect(backend.inputsOf(STREAM)).toHaveLength(5);
    expect(on.onLost).toHaveBeenCalledTimes(1);
    expect(on.onSessionEnded).toHaveBeenCalledTimes(1);
  });

  it("stops waiting to reconnect when it is aborted", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const backend = mockBackend({ [STREAM]: () => streamOf() });
    const abort = new AbortController();

    const running = keepStreamOpen(5, liveHandlers(), abort.signal);
    await vi.advanceTimersByTimeAsync(0);
    abort.abort();
    await running;

    expect(backend.inputsOf(STREAM)).toHaveLength(1);
  });
});
