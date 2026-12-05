import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ChatMessage } from "@createrington/shared/admin-chat";
import { AdminChatProvider } from "@/contexts/admin-chat/admin-chat-provider";
import { AdminChat } from "@/features/admin-chat/admin-chat";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import type { Answers } from "@/test/backend";
import { ADMIN, PLAYER, renderWith } from "@/test/render";

type Transcript = RouterOutput["admin"]["chat"]["messages"]["list"];

const STREAM = "GET /api/claude-chat/stream";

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

function reply(id: number, content: string): ChatMessage {
  return {
    id,
    role: "assistant",
    content,
    createdAt: "2026-11-28T12:00:05.000Z",
  };
}

const NO_SESSION: RouterOutput["admin"]["chat"]["sessions"]["current"] = {
  id: null,
  active: false,
  model: null,
};

const EMPTY: Transcript = { sessionActive: true, messages: [] };

function renderChat(answers: Answers, user = ADMIN) {
  return renderWith(
    <AdminChatProvider>
      <AdminChat />
    </AdminChatProvider>,
    {
      user,
      path: "/admin/players",
      answers: {
        "admin.chat.enabled": true,
        "admin.chat.sessions.current": NO_SESSION,
        [STREAM]: liveStream,
        ...answers,
      },
    },
  );
}

beforeEach(() => {
  localStorage.setItem("admin-chat:bubble-visible", "1");
});

afterEach(() => {
  cleanup();
  for (const controller of streams.splice(0)) {
    try {
      controller.close();
    } catch {
      continue;
    }
  }
});

describe("AdminChat", () => {
  it("stays hidden from players and asks the server nothing", async () => {
    const { backend } = renderWith(
      <AdminChatProvider>
        <AdminChat />
      </AdminChatProvider>,
      { user: PLAYER },
    );

    await act(() => Promise.resolve());

    expect(screen.queryByRole("button", { name: "Open assistant" })).toBeNull();
    expect(backend.routes()).toEqual([]);
  });

  it("stays hidden when the assistant is turned off for this app", async () => {
    const { backend } = renderChat({ "admin.chat.enabled": false });

    await waitFor(() =>
      expect(backend.routes()).toContain("admin.chat.enabled"),
    );

    expect(screen.queryByRole("button", { name: "Open assistant" })).toBeNull();
  });

  it("hides the bubble the admin turned off but still opens on Ctrl+I", async () => {
    localStorage.removeItem("admin-chat:bubble-visible");
    const { user, backend } = renderChat({});
    await waitFor(() =>
      expect(backend.routes()).toContain("admin.chat.enabled"),
    );
    expect(screen.queryByRole("button", { name: "Open assistant" })).toBeNull();

    await user.keyboard("{Control>}i{/Control}");

    expect(
      await screen.findByRole("dialog", { name: "Createrington Assistant" }),
    ).toBeTruthy();
  });

  it("starts a chat, sends a question and shows the streamed answer", async () => {
    const { user, backend } = renderChat({
      "admin.chat.sessions.start": { sessionId: 8, model: "claude-opus-5-5" },
      "admin.chat.messages.list": EMPTY,
      "admin.chat.messages.send": undefined,
    });

    await user.click(
      await screen.findByRole("button", { name: "Open assistant" }),
    );
    await user.click(await screen.findByRole("button", { name: "Start chat" }));
    const box = await screen.findByRole("textbox");
    await user.type(box, "Who is online?{Enter}");

    expect(await screen.findByText("Who is online?")).toBeTruthy();
    const [sent] = backend.inputsOf(
      "admin.chat.messages.send",
    ) as RouterInput["admin"]["chat"]["messages"]["send"][];
    expect(sent).toMatchObject({ sessionId: 8, message: "Who is online?" });
    await waitFor(() => expect(streams).toHaveLength(1));
    await push("message", reply(2, "Steve and Alex."));

    expect(await screen.findByText("Steve and Alex.")).toBeTruthy();
  });

  it("marks a reply that arrives while the panel is closed", async () => {
    const { user } = renderChat({
      "admin.chat.sessions.current": {
        id: 8,
        active: true,
        model: "claude-opus-5-5",
      },
      "admin.chat.messages.list": EMPTY,
    });
    await user.click(
      await screen.findByRole("button", { name: "Open assistant" }),
    );
    await waitFor(() => expect(streams).toHaveLength(1));
    await user.click(screen.getByRole("button", { name: "Close assistant" }));

    await push("message", reply(3, "Done, the ban is lifted."));

    expect(await screen.findByLabelText("New message")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Open assistant/ }));
    expect(await screen.findByText("Done, the ban is lifted.")).toBeTruthy();
    expect(screen.queryByLabelText("New message")).toBeNull();
  });
});
