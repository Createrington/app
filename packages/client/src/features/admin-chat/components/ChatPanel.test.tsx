import { useState, type ComponentProps } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ChatMessage } from "@createrington/shared/admin-chat";
import { ChatPanel } from "@/features/admin-chat/components/ChatPanel";
import { ADMIN, renderWith } from "@/test/render";

type PanelProps = ComponentProps<typeof ChatPanel>;

const MESSAGES: ChatMessage[] = [
  {
    id: 1,
    role: "user",
    content: "Who is online?",
    createdAt: "2026-11-28T12:00:00.000Z",
  },
  {
    id: 2,
    role: "assistant",
    content: "Steve and Alex.",
    createdAt: "2026-11-28T12:00:05.000Z",
  },
];

const ACTIVE: Partial<PanelProps> = {
  sessionId: 5,
  sessionActive: true,
  activeModel: "claude-opus-5-5",
  messages: MESSAGES,
};

function Panel(props: Omit<PanelProps, "input" | "onInputChange">) {
  const [input, setInput] = useState("");
  return <ChatPanel {...props} input={input} onInputChange={setInput} />;
}

function renderPanel(overrides: Partial<PanelProps> = {}) {
  const props = {
    pathname: "/admin/players",
    fullscreen: false,
    expanded: false,
    onExpandedChange: vi.fn(),
    withLauncher: true,
    messages: [],
    sessionId: null,
    sessionActive: false,
    activeModel: null,
    starting: false,
    sending: false,
    awaitingReply: false,
    onStart: vi.fn(),
    onSend: vi.fn(),
    onEnd: vi.fn(),
    onClose: vi.fn(),
    navigate: vi.fn(),
    ...overrides,
  } satisfies Omit<PanelProps, "input" | "onInputChange">;
  const rendered = renderWith(<Panel {...props} />, { user: ADMIN });
  return { ...rendered, props };
}

describe("ChatPanel", () => {
  it("offers to start a chat when there is none", async () => {
    const { user, props } = renderPanel();

    expect(screen.getByText("Idle")).toBeTruthy();
    expect(screen.getByText("/admin/players")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Start chat" }));

    expect(props.onStart).toHaveBeenCalledWith();
  });

  it("starts a chat with a suggested question", async () => {
    const { user, props } = renderPanel();

    await user.click(
      screen.getByRole("button", { name: "Summarize recent bans this week" }),
    );

    expect(props.onStart).toHaveBeenCalledWith(
      "Summarize recent bans this week",
    );
  });

  it("keeps the start buttons off while a chat is starting", () => {
    renderPanel({ starting: true });

    expect(screen.getByRole("button", { name: /Start chat/ })).toHaveProperty(
      "disabled",
      true,
    );
    expect(
      screen.getByRole("button", {
        name: "Find a player by Minecraft username",
      }),
    ).toHaveProperty("disabled", true);
  });

  it("shows the conversation and the model replying in a running chat", () => {
    renderPanel(ACTIVE);

    expect(screen.getByText("Active")).toBeTruthy();
    expect(screen.getByText("Who is online?")).toBeTruthy();
    expect(screen.getByText("Steve and Alex.")).toBeTruthy();
    expect(screen.getByText("Opus 5.5")).toBeTruthy();
    expect(screen.getByRole("textbox")).toBeTruthy();
  });

  it("sends what was typed and empties the box", async () => {
    const { user, props } = renderPanel(ACTIVE);
    const box = screen.getByRole("textbox");

    await user.type(box, "And who is offline?{Enter}");

    expect(props.onSend).toHaveBeenCalledWith("And who is offline?");
    expect(box).toHaveProperty("value", "");
  });

  it("does not send a blank message", async () => {
    const { user, props } = renderPanel(ACTIVE);

    await user.type(screen.getByRole("textbox"), "   {Enter}");

    expect(props.onSend).not.toHaveBeenCalled();
  });

  it("ends the running session", async () => {
    const { user, props } = renderPanel(ACTIVE);

    await user.click(screen.getByRole("button", { name: "End session" }));

    expect(props.onEnd).toHaveBeenCalled();
  });

  it("keeps a finished chat readable and offers a new one", async () => {
    const { user, props } = renderPanel({ ...ACTIVE, sessionActive: false });

    expect(screen.getByText("Session ended")).toBeTruthy();
    expect(screen.getByText("Steve and Alex.")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    const [headerButton, footerButton] = screen.getAllByRole("button", {
      name: "Start new chat",
    });
    await user.click(headerButton);
    await user.click(footerButton);

    expect(props.onStart).toHaveBeenCalledTimes(2);
  });

  it("goes back to the start screen for a finished chat with no messages", () => {
    renderPanel({ sessionId: 5, sessionActive: false, messages: [] });

    expect(screen.getByRole("button", { name: "Start chat" })).toBeTruthy();
  });

  it("closes from the header", async () => {
    const { user, props } = renderPanel();

    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(props.onClose).toHaveBeenCalled();
  });

  it("stays a side panel until it is expanded", async () => {
    const { user, props } = renderPanel();

    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Expand" }));

    expect(props.onExpandedChange).toHaveBeenCalledWith(true);
  });

  it("becomes a dialog when expanded and collapses on Escape", async () => {
    const { user, props } = renderPanel({ expanded: true });

    expect(
      screen.getByRole("dialog", { name: "Createrington Assistant" }),
    ).toBeTruthy();
    await user.keyboard("{Escape}");

    expect(props.onExpandedChange).toHaveBeenCalledWith(false);
  });

  it("collapses from the header when expanded", async () => {
    const { user, props } = renderPanel({ expanded: true });

    await user.click(screen.getByRole("button", { name: "Collapse" }));

    expect(props.onExpandedChange).toHaveBeenCalledWith(false);
  });

  it("keeps Tab inside the expanded dialog", async () => {
    const { user } = renderPanel({ ...ACTIVE, expanded: true });
    const buttons = screen.getAllByRole("button");
    const first = buttons[0];
    const send = screen.getByRole("button", { name: "Send message" });
    await user.type(screen.getByRole("textbox"), "x");

    send.focus();
    await user.tab();
    expect(document.activeElement).toBe(first);
    await user.tab({ shift: true });

    expect(document.activeElement).toBe(send);
  });

  it("fills the screen on a phone with a back button instead of resize controls", async () => {
    const { user, props } = renderPanel({ fullscreen: true });

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Expand" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(props.onClose).toHaveBeenCalled();
  });

  it("gives focus back to where it was when the panel closes", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const { unmount } = renderPanel();

    expect(document.activeElement).not.toBe(opener);
    unmount();

    expect(document.activeElement).toBe(opener);
    opener.remove();
  });
});
