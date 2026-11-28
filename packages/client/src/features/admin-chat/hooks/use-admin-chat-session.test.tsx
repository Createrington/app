import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type {
  ChatActionRecord,
  ChatMessage,
} from "@createrington/shared/admin-chat";
import { useAdminChatSession } from "@/features/admin-chat/hooks/use-admin-chat-session";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { deferred, fails, type Answers } from "@/test/backend";
import { ADMIN, renderHookWith } from "@/test/render";

type Current = RouterOutput["admin"]["chat"]["sessions"]["current"];
type Transcript = RouterOutput["admin"]["chat"]["messages"]["list"];
type Started = RouterOutput["admin"]["chat"]["sessions"]["start"];
type SendInput = RouterInput["admin"]["chat"]["messages"]["send"];
type StartInput = RouterInput["admin"]["chat"]["sessions"]["start"];

const STREAM = "GET /api/claude-chat/stream";

const ACTIVE: Current = { id: 5, active: true, model: "claude-opus-5-5" };
const FINISHED: Current = { id: 5, active: false, model: "claude-opus-5-5" };

const QUESTION: ChatMessage = {
  id: 1,
  role: "user",
  content: "Who is online?",
  createdAt: "2026-11-28T12:00:00.000Z",
};

const ANSWER: ChatMessage = {
  id: 2,
  role: "assistant",
  content: "Steve and Alex.",
  createdAt: "2026-11-28T12:00:05.000Z",
};

const TRANSCRIPT: Transcript = {
  sessionActive: true,
  messages: [QUESTION, ANSWER],
};

const NAVIGATE_RECORD: ChatActionRecord = {
  id: 9,
  sessionId: 5,
  chatMessageId: 2,
  type: "navigate",
  payload: { type: "navigate", path: "/admin/players" },
  createdAt: "2026-11-28T12:00:06.000Z",
};

function transcriptOf(input: unknown): Transcript {
  const { sessionId } =
    input as RouterInput["admin"]["chat"]["messages"]["list"];
  return sessionId === 5
    ? { ...TRANSCRIPT, sessionActive: false }
    : { sessionActive: true, messages: [] };
}

const streams: ReadableStreamDefaultController<Uint8Array>[] = [];

function liveStream(): Response {
  return new Response(
    new ReadableStream<Uint8Array>({
      start: (controller) => void streams.push(controller),
    }),
    { headers: { "content-type": "text/event-stream" } },
  );
}

async function push(event: string, data: unknown): Promise<void> {
  const frame = `event: ${event}
data: ${JSON.stringify(data)}

`;
  await act(async () => {
    streams[streams.length - 1]?.enqueue(new TextEncoder().encode(frame));
    await Promise.resolve();
  });
}

function closeStreams(): void {
  for (const controller of streams.splice(0)) {
    try {
      controller.close();
    } catch {
      continue;
    }
  }
}

afterEach(() => {
  cleanup();
  closeStreams();
});

function renderSession(
  answers: Answers,
  { open = true, isAdmin = true, path = "/admin/players" } = {},
) {
  return renderHookWith(() => useAdminChatSession({ isAdmin, open }), {
    user: ADMIN,
    path,
    answers: { [STREAM]: liveStream, ...answers },
  });
}

function contents(messages: ChatMessage[]): string[] {
  return messages.map((message) => message.content);
}

describe("useAdminChatSession", () => {
  it("asks for nothing when the user is not an admin", async () => {
    const { result, backend } = renderSession({}, { isAdmin: false });

    await act(() => Promise.resolve());

    expect(backend.routes()).toEqual([]);
    expect(result.current.sessionId).toBeNull();
    expect(result.current.messages).toEqual([]);
  });

  it("loads the running session and its transcript when the panel opens", async () => {
    const { result } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
    });

    await waitFor(() =>
      expect(contents(result.current.messages)).toEqual([
        "Who is online?",
        "Steve and Alex.",
      ]),
    );
    expect(result.current.sessionId).toBe(5);
    expect(result.current.sessionActive).toBe(true);
    expect(result.current.activeModel).toBe("claude-opus-5-5");
  });

  it("keeps the transcript closed while the panel is closed", async () => {
    const { result, backend } = renderSession(
      { "admin.chat.sessions.current": ACTIVE },
      { open: false },
    );

    await waitFor(() => expect(result.current.sessionId).toBe(5));

    expect(backend.routes()).not.toContain("admin.chat.messages.list");
    expect(result.current.messages).toEqual([]);
  });

  it("does not open a stream for a finished session", async () => {
    const { result, backend } = renderSession({
      "admin.chat.sessions.current": FINISHED,
      "admin.chat.messages.list": { ...TRANSCRIPT, sessionActive: false },
    });

    await waitFor(() => expect(result.current.messages).toHaveLength(2));

    expect(result.current.sessionActive).toBe(false);
    expect(backend.routes()).not.toContain(STREAM);
  });

  it("adds a reply that arrives over the stream", async () => {
    const { result } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": { sessionActive: true, messages: [QUESTION] },
    });
    await waitFor(() => expect(streams).toHaveLength(1));
    await waitFor(() => expect(result.current.messages).toHaveLength(1));

    await push("message", ANSWER);

    await waitFor(() =>
      expect(contents(result.current.messages)).toEqual([
        "Who is online?",
        "Steve and Alex.",
      ]),
    );
  });

  it("replaces a reply that is still being written with its next version", async () => {
    const { result } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": { sessionActive: true, messages: [QUESTION] },
    });
    await waitFor(() => expect(streams).toHaveLength(1));
    await waitFor(() => expect(result.current.messages).toHaveLength(1));

    await push("message", { ...ANSWER, content: "Steve", kind: "streaming" });
    await push("message", ANSWER);

    await waitFor(() =>
      expect(contents(result.current.messages)).toEqual([
        "Who is online?",
        "Steve and Alex.",
      ]),
    );
  });

  it("attaches an action from the stream to its message once", async () => {
    const { result } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
    });
    await waitFor(() => expect(streams).toHaveLength(1));
    await waitFor(() => expect(result.current.messages).toHaveLength(2));

    await push("action", { action: NAVIGATE_RECORD });
    await push("action", { action: NAVIGATE_RECORD });

    await waitFor(() =>
      expect(result.current.messages[1].actions).toEqual([NAVIGATE_RECORD]),
    );
    expect(result.current.messages[0].actions).toBeUndefined();
  });

  it("keeps an attached action when the same message is sent again without it", async () => {
    const { result } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
    });
    await waitFor(() => expect(streams).toHaveLength(1));
    await waitFor(() => expect(result.current.messages).toHaveLength(2));
    await push("action", { action: NAVIGATE_RECORD });
    await waitFor(() =>
      expect(result.current.messages[1].actions).toHaveLength(1),
    );

    await push("message", { ...ANSWER, content: "Steve and Alex are online." });

    await waitFor(() =>
      expect(result.current.messages[1].content).toBe(
        "Steve and Alex are online.",
      ),
    );
    expect(result.current.messages[1].actions).toEqual([NAVIGATE_RECORD]);
  });

  it("marks the session finished when the stream says it ended", async () => {
    const { result } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
    });
    await waitFor(() => expect(streams).toHaveLength(1));

    await push("session_ended", {});

    await waitFor(() => expect(result.current.sessionActive).toBe(false));
    expect(result.current.messages).toHaveLength(2);
  });

  it("shows a sent message at once and waits for the reply", async () => {
    const sent = deferred();
    const { result, backend } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
      "admin.chat.messages.send": () => sent.promise,
    });
    await waitFor(() => expect(result.current.messages).toHaveLength(2));

    act(() => void result.current.send("  How many bans today?  "));

    await waitFor(() =>
      expect(
        result.current.messages[result.current.messages.length - 1]?.content,
      ).toBe("How many bans today?"),
    );
    expect(result.current.awaitingReply).toBe(true);
    await waitFor(() =>
      expect(backend.inputsOf("admin.chat.messages.send")).toHaveLength(1),
    );
    const [input] = backend.inputsOf("admin.chat.messages.send") as SendInput[];
    expect(input).toMatchObject({
      sessionId: 5,
      message: "How many bans today?",
      pageContext: {
        type: "admin",
        owner: "Createrington",
        repo: "app",
        pathname: "/admin/players",
      },
    });
    sent.resolve(undefined);
    await act(() => sent.promise);
  });

  it("tells the assistant the message came from a public page outside the admin area", async () => {
    const { result, backend } = renderSession(
      {
        "admin.chat.sessions.current": ACTIVE,
        "admin.chat.messages.list": TRANSCRIPT,
        "admin.chat.messages.send": undefined,
      },
      { path: "/leaderboards?tab=playtime" },
    );
    await waitFor(() => expect(result.current.messages).toHaveLength(2));

    await act(() => result.current.send("What is on this page?"));

    const [input] = backend.inputsOf("admin.chat.messages.send") as SendInput[];
    expect(input.pageContext).toMatchObject({
      type: "page",
      pathname: "/leaderboards",
      search: "?tab=playtime",
    });
  });

  it("swaps the shown message for the server copy instead of showing it twice", async () => {
    const { result } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
      "admin.chat.messages.send": undefined,
    });
    await waitFor(() => expect(streams).toHaveLength(1));
    await waitFor(() => expect(result.current.messages).toHaveLength(2));
    await act(() => result.current.send("How many bans today?"));

    await push("message", {
      id: 3,
      role: "user",
      content: "How many bans today?",
      createdAt: "2026-11-28T12:01:00.000Z",
    } satisfies ChatMessage);

    await waitFor(() =>
      expect(result.current.messages.map((message) => message.id)).toEqual([
        1, 2, 3,
      ]),
    );
  });

  it("stops waiting once the assistant replies", async () => {
    const { result } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
      "admin.chat.messages.send": undefined,
    });
    await waitFor(() => expect(streams).toHaveLength(1));
    await waitFor(() => expect(result.current.messages).toHaveLength(2));
    await act(() => result.current.send("And who is offline?"));
    expect(result.current.awaitingReply).toBe(true);

    await push("message", { ...ANSWER, id: 4, content: "Everyone else." });

    await waitFor(() => expect(result.current.awaitingReply).toBe(false));
  });

  it("takes back a message the server would not accept and says so", async () => {
    const { result } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
      "admin.chat.messages.send": fails("SERVICE_UNAVAILABLE"),
    });
    await waitFor(() => expect(result.current.messages).toHaveLength(2));

    await act(() => result.current.send("Are you there?"));

    expect(await screen.findByText("Couldn't send your message")).toBeTruthy();
    expect(contents(result.current.messages)).toEqual([
      "Who is online?",
      "Steve and Alex.",
    ]);
    expect(result.current.awaitingReply).toBe(false);
  });

  it("ignores a blank message", async () => {
    const { result, backend } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
    });
    await waitFor(() => expect(result.current.messages).toHaveLength(2));

    await act(() => result.current.send("   "));

    expect(backend.routes()).not.toContain("admin.chat.messages.send");
    expect(result.current.messages).toHaveLength(2);
  });

  it("starts a fresh chat with an empty transcript", async () => {
    const started: Started = { sessionId: 6, model: "claude-opus-5-5" };
    const { result, backend } = renderSession({
      "admin.chat.sessions.current": FINISHED,
      "admin.chat.messages.list": transcriptOf,
      "admin.chat.sessions.start": started,
    });
    await waitFor(() => expect(result.current.messages).toHaveLength(2));

    await act(() => result.current.start());

    await waitFor(() => expect(result.current.sessionId).toBe(6));
    expect(result.current.sessionActive).toBe(true);
    expect(result.current.messages).toEqual([]);
    const [input] = backend.inputsOf(
      "admin.chat.sessions.start",
    ) as StartInput[];
    expect(input.pageContext).toMatchObject({
      type: "admin-chat",
      pathname: "/admin/players",
    });
    expect(backend.routes()).not.toContain("admin.chat.messages.send");
  });

  it("sends the picked starter question as the first message of a new chat", async () => {
    const started: Started = { sessionId: 6, model: "claude-opus-5-5" };
    const { result, backend } = renderSession({
      "admin.chat.sessions.current": { id: null, active: false, model: null },
      "admin.chat.sessions.start": started,
      "admin.chat.messages.list": transcriptOf,
      "admin.chat.messages.send": undefined,
    });
    await waitFor(() =>
      expect(backend.routes()).toContain("admin.chat.sessions.current"),
    );

    await act(() => result.current.start("  Summarize recent bans this week "));

    await waitFor(() =>
      expect(backend.inputsOf("admin.chat.messages.send")).toHaveLength(1),
    );
    const [input] = backend.inputsOf("admin.chat.messages.send") as SendInput[];
    expect(input).toMatchObject({
      sessionId: 6,
      message: "Summarize recent bans this week",
    });
    expect(contents(result.current.messages)).toEqual([
      "Summarize recent bans this week",
    ]);
    expect(result.current.awaitingReply).toBe(true);
  });

  it("drops the starter question when it cannot be sent", async () => {
    const started: Started = { sessionId: 6, model: "claude-opus-5-5" };
    const { result } = renderSession({
      "admin.chat.sessions.current": { id: null, active: false, model: null },
      "admin.chat.sessions.start": started,
      "admin.chat.messages.list": transcriptOf,
      "admin.chat.messages.send": fails("INTERNAL_SERVER_ERROR"),
    });

    await act(() =>
      result.current.start("Explain how playtime tracking works"),
    );

    expect(await screen.findByText("Couldn't send your message")).toBeTruthy();
    await waitFor(() => expect(result.current.messages).toEqual([]));
    expect(result.current.awaitingReply).toBe(false);
  });

  it("says so when a new chat cannot be started", async () => {
    const { result } = renderSession({
      "admin.chat.sessions.current": FINISHED,
      "admin.chat.messages.list": { ...TRANSCRIPT, sessionActive: false },
      "admin.chat.sessions.start": fails("SERVICE_UNAVAILABLE"),
    });
    await waitFor(() => expect(result.current.sessionId).toBe(5));

    await act(() => result.current.start());

    expect(await screen.findByText("Couldn't start a new chat")).toBeTruthy();
    expect(result.current.sessionId).toBe(5);
  });

  it("ends the running session", async () => {
    const { result, backend } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
      "admin.chat.sessions.end": undefined,
    });
    await waitFor(() => expect(result.current.sessionActive).toBe(true));

    await act(() => result.current.end());

    expect(backend.inputsOf("admin.chat.sessions.end")).toEqual([
      { sessionId: 5 },
    ]);
    expect(result.current.sessionActive).toBe(false);
  });

  it("keeps the session running when ending it fails", async () => {
    const { result } = renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
      "admin.chat.sessions.end": fails("INTERNAL_SERVER_ERROR"),
    });
    await waitFor(() => expect(result.current.sessionActive).toBe(true));

    await act(() => result.current.end());

    expect(await screen.findByText("Couldn't end the chat")).toBeTruthy();
    expect(result.current.sessionActive).toBe(true);
  });

  it("says so when the session cannot be loaded", async () => {
    renderSession({
      "admin.chat.sessions.current": fails("INTERNAL_SERVER_ERROR"),
    });

    expect(
      await screen.findByText("Couldn't load your assistant session"),
    ).toBeTruthy();
  });

  it("says so when the chat history cannot be loaded", async () => {
    renderSession({
      "admin.chat.sessions.current": FINISHED,
      "admin.chat.messages.list": fails("INTERNAL_SERVER_ERROR"),
    });

    expect(
      await screen.findByText("Couldn't load the chat history"),
    ).toBeTruthy();
  });

  it("says so when the assistant stream is refused", async () => {
    renderSession({
      "admin.chat.sessions.current": ACTIVE,
      "admin.chat.messages.list": TRANSCRIPT,
      [STREAM]: fails("FORBIDDEN"),
    });

    expect(
      await screen.findByText("Lost connection to the assistant"),
    ).toBeTruthy();
  });
});
