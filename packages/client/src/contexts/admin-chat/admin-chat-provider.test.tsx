import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useAdminChat } from "@/contexts/admin-chat";
import { AdminChatProvider } from "@/contexts/admin-chat/admin-chat-provider";
import type { AdminChatContextType } from "@/contexts/admin-chat/types";
import { ADMIN, PLAYER, renderWith } from "@/test/render";

const BUBBLE_KEY = "admin-chat:bubble-visible";

let chat: AdminChatContextType;

function Probe({
  onRender,
}: {
  onRender: (value: AdminChatContextType) => void;
}) {
  const value = useAdminChat();
  onRender(value);
  return (
    <p>
      {value.enabled ? "Chat on" : "Chat off"},{" "}
      {value.drawerOpen ? "open" : "closed"},{" "}
      {value.expanded ? "expanded" : "docked"},{" "}
      {value.bubbleVisible ? "bubble" : "no bubble"}
    </p>
  );
}

function renderChat(options: Parameters<typeof renderWith>[1]) {
  return renderWith(
    <AdminChatProvider>
      <Probe onRender={(value) => (chat = value)} />
    </AdminChatProvider>,
    options,
  );
}

function pressCtrlI(init: KeyboardEventInit = {}) {
  fireEvent.keyDown(window, { key: "i", ctrlKey: true, ...init });
}

describe("AdminChatProvider", () => {
  it("stays off for a player without asking the server", () => {
    const { backend } = renderChat({ user: PLAYER });

    expect(screen.getByText(/^Chat off/)).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });

  it("turns on for an admin once the server says the assistant is enabled", async () => {
    renderChat({ user: ADMIN, answers: { "admin.chat.enabled": true } });

    expect(await screen.findByText(/^Chat on/)).toBeTruthy();
  });

  it("stays off for an admin when the assistant is not configured", async () => {
    const { backend } = renderChat({
      user: ADMIN,
      answers: { "admin.chat.enabled": false },
    });

    await waitFor(() =>
      expect(backend.routes()).toContain("admin.chat.enabled"),
    );
    expect(screen.getByText(/^Chat off/)).toBeTruthy();
  });

  it("opens, expands and closes the drawer", () => {
    renderChat({ user: PLAYER });

    act(() => chat.setExpanded(true));
    expect(screen.getByText(/closed, docked/)).toBeTruthy();

    act(() => chat.openDrawer());
    expect(screen.getByText(/open, docked/)).toBeTruthy();
    act(() => chat.setExpanded(true));
    expect(screen.getByText(/open, expanded/)).toBeTruthy();

    act(() => chat.closeDrawer());
    expect(screen.getByText(/closed, docked/)).toBeTruthy();

    act(() => chat.openDrawer({ expanded: true }));
    expect(screen.getByText(/open, expanded/)).toBeTruthy();
    act(() => chat.toggleDrawer());
    expect(screen.getByText(/closed, docked/)).toBeTruthy();
    act(() => chat.toggleDrawer());
    expect(screen.getByText(/open, docked/)).toBeTruthy();
  });

  it("toggles the expanded drawer with Ctrl+I when enabled", async () => {
    renderChat({ user: ADMIN, answers: { "admin.chat.enabled": true } });
    await screen.findByText(/^Chat on/);

    pressCtrlI();
    expect(screen.getByText(/open, expanded/)).toBeTruthy();

    pressCtrlI({ key: "I", ctrlKey: false, metaKey: true });
    expect(screen.getByText(/closed, docked/)).toBeTruthy();

    pressCtrlI({ shiftKey: true });
    expect(screen.getByText(/closed, docked/)).toBeTruthy();
  });

  it("ignores Ctrl+I while the assistant is off", async () => {
    const { backend } = renderChat({
      user: ADMIN,
      answers: { "admin.chat.enabled": false },
    });
    await waitFor(() =>
      expect(backend.routes()).toContain("admin.chat.enabled"),
    );

    pressCtrlI();

    expect(screen.getByText(/closed, docked/)).toBeTruthy();
  });

  it("remembers whether the bubble is shown", () => {
    localStorage.setItem(BUBBLE_KEY, "1");
    renderChat({ user: PLAYER });
    expect(screen.getByText(/, bubble$/)).toBeTruthy();

    act(() => chat.setBubbleVisible(false));

    expect(screen.getByText(/no bubble$/)).toBeTruthy();
    expect(localStorage.getItem(BUBBLE_KEY)).toBe("0");
  });
});
