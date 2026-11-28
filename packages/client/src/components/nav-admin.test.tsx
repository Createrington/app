import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { NavAdmin } from "@/components/nav-admin";
import { SidebarMenu, SidebarProvider } from "@/components/ui/sidebar";
import { AdminChatContext } from "@/contexts/admin-chat/context";
import type { AdminChatContextType } from "@/contexts/admin-chat/types";
import { ADMIN, renderWith } from "@/test/render";

function chatOf(overrides: Partial<AdminChatContextType> = {}) {
  return {
    enabled: true,
    bubbleVisible: true,
    drawerOpen: false,
    expanded: false,
    openDrawer: vi.fn(),
    closeDrawer: vi.fn(),
    toggleDrawer: vi.fn(),
    setExpanded: vi.fn(),
    setBubbleVisible: vi.fn(),
    ...overrides,
  } satisfies AdminChatContextType;
}

function renderNav(chat: AdminChatContextType) {
  return renderWith(
    <AdminChatContext.Provider value={chat}>
      <SidebarProvider>
        <SidebarMenu>
          <NavAdmin items={[{ title: "Players", url: "/admin/players" }]} />
        </SidebarMenu>
        <Routes>
          <Route
            path="/admin/tools/chat-history"
            element={<p>Chat history page</p>}
          />
          <Route path="*" element={null} />
        </Routes>
      </SidebarProvider>
    </AdminChatContext.Provider>,
    { user: ADMIN, path: "/admin/players" },
  );
}

describe("NavAdmin", () => {
  it("lists the admin pages", () => {
    renderNav(chatOf());

    expect(
      screen.getByRole("link", { name: "Players" }).getAttribute("href"),
    ).toBe("/admin/players");
  });

  it("opens the assistant from its row", async () => {
    const chat = chatOf();
    const { user } = renderNav(chat);

    await user.click(screen.getByRole("button", { name: "Assistant" }));

    expect(chat.toggleDrawer).toHaveBeenCalledOnce();
  });

  it("hides the assistant bubble from the options menu", async () => {
    const chat = chatOf({ bubbleVisible: true });
    const { user } = renderNav(chat);

    await user.click(screen.getByRole("button", { name: "Assistant options" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Hide bubble" }),
    );

    expect(chat.setBubbleVisible).toHaveBeenCalledWith(false);
  });

  it("shows a hidden assistant bubble from the options menu", async () => {
    const chat = chatOf({ bubbleVisible: false });
    const { user } = renderNav(chat);

    await user.click(screen.getByRole("button", { name: "Assistant options" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Show bubble" }),
    );

    expect(chat.setBubbleVisible).toHaveBeenCalledWith(true);
  });

  it("opens the chat history from the options menu", async () => {
    const { user } = renderNav(chatOf());

    await user.click(screen.getByRole("button", { name: "Assistant options" }));
    await user.click(await screen.findByRole("menuitem", { name: "History" }));

    expect(await screen.findByText("Chat history page")).toBeTruthy();
  });

  it("leaves the assistant out while the chat is turned off", () => {
    renderNav(chatOf({ enabled: false }));

    expect(screen.queryByRole("button", { name: "Assistant" })).toBeNull();
    expect(screen.getByRole("link", { name: "Players" })).toBeTruthy();
  });
});
