import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  MessageSource,
  SocketEvent,
  SubscriptionType,
  type CachedMessage,
  type ServerInitialDataPayload,
  type ServerStatus,
} from "@createrington/shared/socket";
import { SidebarProvider } from "@/components/ui/sidebar";
import { ServerChat } from "@/features/chat/server-chat";
import type { OnlinePlayer } from "@/contexts/player-data/types";
import { deferred } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";
import { fakeSocket, type FakeSocket } from "@/test/socket";

const SURVIVAL: ServerStatus = {
  serverId: 1,
  serverName: "Survival",
  serverSlug: "survival",
  online: true,
  maintenance: false,
  scheduledMaintenance: null,
  playerCount: 2,
  maxPlayers: 50,
  lastUpdate: "2026-11-28T12:00:00.000Z",
};

const CREATIVE: ServerStatus = {
  ...SURVIVAL,
  serverId: 2,
  serverName: "Creative",
  serverSlug: "creative",
  online: false,
  playerCount: 0,
};

const START_MS = Date.parse("2026-11-28T12:00:00.000Z");

function message(
  id: string,
  content: string,
  overrides: Partial<CachedMessage> = {},
): CachedMessage {
  return {
    messageId: id,
    channelId: "c1",
    serverId: 1,
    authorId: "u1",
    authorUsername: "steve",
    authorDisplayname: "Steve",
    authorAvatarUrl: "",
    authorTag: "steve",
    content,
    createdAt: new Date(START_MS + Number(id) * 1000).toISOString(),
    attachments: [],
    embeds: [],
    isBot: false,
    source: MessageSource.DISCORD,
    ...overrides,
  };
}

function historyOf(messages: CachedMessage[]): ServerInitialDataPayload {
  return {
    serverId: 1,
    status: SURVIVAL,
    players: [],
    messages,
    timestamp: "2026-11-28T12:00:00.000Z",
  };
}

function Sidebar({ children }: { children: ReactNode }) {
  return <SidebarProvider>{children}</SidebarProvider>;
}

function renderChat({
  path = "/chat/survival",
  socket = fakeSocket({ initialData: historyOf([]) }),
  servers = [SURVIVAL, CREATIVE],
  players = [] as OnlinePlayer[],
  user = PLAYER,
}: {
  path?: string;
  socket?: FakeSocket;
  servers?: ServerStatus[];
  players?: OnlinePlayer[];
  user?: typeof PLAYER | null;
} = {}) {
  return renderWith(
    <Sidebar>
      <ServerChat />
    </Sidebar>,
    { path, route: "/chat/:serverSlug", socket, servers, players, user },
  );
}

function GoTo({ path }: { path: string }) {
  const navigate = useNavigate();
  return <button onClick={() => void navigate(path)}>Go to {path}</button>;
}

function scrollUpFrom(element: HTMLElement) {
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(1000);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(200);
  for (let el: HTMLElement | null = element; el; el = el.parentElement) {
    el.scrollTop = 0;
    fireEvent.scroll(el);
  }
}

function pushUpdate(socket: FakeSocket, payload: unknown) {
  act(() => socket.emit(SocketEvent.UPDATE_MESSAGE, payload));
}

describe("ServerChat", () => {
  it("shows the server and its recent messages", async () => {
    const socket = fakeSocket({
      initialData: historyOf([
        message("1", "Anyone up for the nether?"),
        message("2", "Sure, give me a minute", {
          authorUsername: "alex",
          authorDisplayname: "Alex",
        }),
      ]),
    });
    renderChat({ socket });

    expect(screen.getByRole("heading", { name: "Survival" })).toBeTruthy();
    expect(screen.getByText("2 / 50 online")).toBeTruthy();
    expect(await screen.findByText("Anyone up for the nether?")).toBeTruthy();
    expect(screen.getByText("Sure, give me a minute")).toBeTruthy();
    expect(screen.getByText("Connected")).toBeTruthy();
  });

  it("asks for this server's history and follows its messages", async () => {
    const socket = fakeSocket({ initialData: historyOf([]) });
    const { unmount } = renderChat({ socket });

    await screen.findByText("No messages yet");

    expect(socket.context.requestInitialData).toHaveBeenCalledWith(1, {
      includeMessages: true,
      messageLimit: 100,
    });
    expect(socket.context.subscribe).toHaveBeenCalledWith(
      SubscriptionType.MESSAGES,
      1,
    );
    unmount();
    expect(socket.context.unsubscribe).toHaveBeenCalledWith(
      SubscriptionType.MESSAGES,
      1,
    );
  });

  it("shows that it is still connecting while the history loads", async () => {
    const socket = fakeSocket();
    const history = deferred<ServerInitialDataPayload>();
    socket.context.requestInitialData = vi.fn(() => history.promise);
    renderChat({ socket });

    expect(screen.getByText("Loading chat...")).toBeTruthy();
    expect(screen.getByText("Connecting...")).toBeTruthy();
    history.resolve(historyOf([message("1", "hi")]));
    await act(() => history.promise);

    expect(await screen.findByText("hi")).toBeTruthy();
  });

  it("adds a message that arrives while the chat is open", async () => {
    const socket = fakeSocket({ initialData: historyOf([]) });
    renderChat({ socket });
    await screen.findByText("No messages yet");

    pushUpdate(socket, {
      serverId: 1,
      type: "new",
      message: message("3", "Server restarts in 5 minutes"),
    });

    expect(
      await screen.findByText("Server restarts in 5 minutes"),
    ).toBeTruthy();
  });

  it("ignores messages meant for another server", async () => {
    const socket = fakeSocket({ initialData: historyOf([]) });
    renderChat({ socket });
    await screen.findByText("No messages yet");

    pushUpdate(socket, {
      serverId: 2,
      type: "new",
      message: message("3", "Creative only", { serverId: 2 }),
    });

    expect(screen.getByText("No messages yet")).toBeTruthy();
  });

  it("shows an edited message in place of the old one", async () => {
    const socket = fakeSocket({
      initialData: historyOf([message("1", "teh nether")]),
    });
    renderChat({ socket });
    await screen.findByText("teh nether");

    pushUpdate(socket, {
      serverId: 1,
      type: "update",
      message: message("1", "the nether"),
    });

    expect(await screen.findByText("the nether")).toBeTruthy();
    expect(screen.queryByText("teh nether")).toBeNull();
  });

  it("removes a deleted message", async () => {
    const socket = fakeSocket({
      initialData: historyOf([message("1", "oops"), message("2", "hello")]),
    });
    renderChat({ socket });
    await screen.findByText("oops");

    pushUpdate(socket, { serverId: 1, type: "delete", messageId: "1" });

    await waitFor(() => expect(screen.queryByText("oops")).toBeNull());
    expect(screen.getByText("hello")).toBeTruthy();
  });

  it("keeps only the latest two hundred messages", async () => {
    const history = Array.from({ length: 200 }, (_, i) =>
      message(String(i + 1), `message number ${i + 1}`),
    );
    const socket = fakeSocket({ initialData: historyOf(history) });
    renderChat({ socket });
    await screen.findByText("message number 1");

    pushUpdate(socket, {
      serverId: 1,
      type: "new",
      message: message("201", "message number 201"),
    });

    expect(await screen.findByText("message number 201")).toBeTruthy();
    expect(screen.queryByText("message number 1")).toBeNull();
    expect(screen.getByText("message number 2")).toBeTruthy();
  });

  it("marks the player list as open from the header", async () => {
    const { user } = renderChat();
    await screen.findByText("No messages yet");

    const toggle = screen.getByRole("button", { name: "Show player list" });
    await user.click(toggle);

    expect(
      screen.getAllByRole("button", { name: "Close player list" }),
    ).toContain(toggle);
  });

  it("says the history failed to load when it does not arrive, and loads it on retry", async () => {
    const socket = fakeSocket();
    socket.context.requestInitialData = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(historyOf([message("1", "back again")]));
    const { user } = renderChat({ socket });

    expect(
      await screen.findByText("Could not load the chat history"),
    ).toBeTruthy();
    expect(screen.queryByText("No messages yet")).toBeNull();
    expect(socket.context.subscribe).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("back again")).toBeTruthy();
    expect(socket.context.subscribe).toHaveBeenCalledWith(
      SubscriptionType.MESSAGES,
      1,
    );
  });

  it("says chat is unavailable for an existing server when the connection failed", () => {
    renderChat({ socket: fakeSocket({ connectionState: "error" }) });

    expect(screen.getByText("Chat is unavailable right now")).toBeTruthy();
    expect(screen.queryByText("Loading chat...")).toBeNull();
  });

  it("says chat is unavailable when the connection was closed for good", () => {
    renderChat({ socket: fakeSocket({ connectionState: "disconnected" }) });

    expect(screen.getByText("Chat is unavailable right now")).toBeTruthy();
  });

  it("keeps loading while the connection comes back", () => {
    renderChat({ socket: fakeSocket({ connectionState: "reconnecting" }) });

    expect(screen.getByText("Loading chat...")).toBeTruthy();
  });

  it("does not carry one server's messages over to the next when its history does not arrive", async () => {
    const socket = fakeSocket();
    socket.context.requestInitialData = vi.fn((serverId?: number) =>
      Promise.resolve(
        serverId === 1 ? historyOf([message("1", "survival only")]) : null,
      ),
    );
    const { user } = renderWith(
      <SidebarProvider>
        <ServerChat />
        <GoTo path="/chat/creative" />
      </SidebarProvider>,
      {
        path: "/chat/survival",
        route: "/chat/:serverSlug",
        socket,
        servers: [SURVIVAL, CREATIVE],
        user: PLAYER,
      },
    );
    await screen.findByText("survival only");

    await user.click(
      screen.getByRole("button", { name: "Go to /chat/creative" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Creative" }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(socket.context.requestInitialData).toHaveBeenCalledTimes(2),
    );
    expect(
      await screen.findByText("Could not load the chat history"),
    ).toBeTruthy();
    expect(screen.queryByText("survival only")).toBeNull();
  });

  it("leaves the unread messages of one server behind when switching to the next", async () => {
    const socket = fakeSocket();
    socket.context.requestInitialData = vi.fn((serverId?: number) =>
      Promise.resolve(
        serverId === 1 ? historyOf([message("1", "survival only")]) : null,
      ),
    );
    renderWith(
      <SidebarProvider>
        <ServerChat />
        <GoTo path="/chat/creative" />
      </SidebarProvider>,
      {
        path: "/chat/survival",
        route: "/chat/:serverSlug",
        socket,
        servers: [SURVIVAL, CREATIVE],
        user: PLAYER,
      },
    );
    scrollUpFrom(await screen.findByText("survival only"));
    pushUpdate(socket, {
      serverId: 1,
      type: "new",
      message: message("2", "while scrolled up"),
    });
    expect(await screen.findByText("New messages")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Go to /chat/creative" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Creative" }),
    ).toBeTruthy();
    expect(screen.queryByText("New messages")).toBeNull();
  });

  it("says when the server is offline", async () => {
    renderChat({ path: "/chat/creative" });

    expect(screen.getByRole("heading", { name: "Creative" })).toBeTruthy();
    expect(screen.getByText("Offline")).toBeTruthy();
    await screen.findByText("No messages yet");
  });

  it("says when the server is in maintenance instead of counting players", async () => {
    renderChat({ servers: [{ ...SURVIVAL, maintenance: true }] });

    expect(screen.getByText("Maintenance")).toBeTruthy();
    expect(screen.queryByText("2 / 50 online")).toBeNull();
    await screen.findByText("No messages yet");
  });

  it("moves an old numeric link to the server's name", async () => {
    renderChat({ path: "/chat/1" });

    expect(
      await screen.findByRole("heading", { name: "Survival" }),
    ).toBeTruthy();
    await screen.findByText("No messages yet");
  });

  it("says when the server does not exist", () => {
    renderChat({ path: "/chat/skyblock" });

    expect(screen.getByText("Server not found")).toBeTruthy();
  });

  it("says chat is unavailable when the connection failed", () => {
    renderChat({
      path: "/chat/skyblock",
      socket: fakeSocket({ connectionState: "error" }),
    });

    expect(screen.getByText("Chat is unavailable right now")).toBeTruthy();
  });

  it("asks a visitor to log in before writing", async () => {
    renderChat({ user: null });
    await screen.findByText("No messages yet");

    expect(
      screen.getByPlaceholderText("Log in to send messages"),
    ).toHaveProperty("disabled", true);
  });
});
