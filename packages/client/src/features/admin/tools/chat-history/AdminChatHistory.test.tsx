import { screen, waitFor, within } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { AdminChatHistory } from "@/features/admin/tools/chat-history/AdminChatHistory";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answer } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Page = RouterOutput["admin"]["chat"]["sessions"]["list"];
type Session = Page["items"][number];
type ListInput = RouterInput["admin"]["chat"]["sessions"]["list"];

const FIRST: Session = {
  id: 41,
  status: "completed",
  title: "Page: Votes",
  createdAt: "2026-11-27T10:00:00.000Z",
  completedAt: "2026-11-27T10:30:00.000Z",
  lastActivityAt: null,
  messageCount: 12,
};

const SECOND: Session = {
  ...FIRST,
  id: 40,
  status: "failed",
  title: "  ",
  messageCount: 3,
};

const OLDER: Session = {
  ...FIRST,
  id: 39,
  status: "abandoned",
  title: "Ban appeal summary",
  messageCount: 1,
};

function Where() {
  return <p>At {useLocation().pathname}</p>;
}

function renderPage(list: Answer) {
  return renderWith(
    <>
      <AdminChatHistory />
      <Where />
    </>,
    {
      user: ADMIN,
      path: "/admin/tools/chat-history",
      answers: { "admin.chat.sessions.list": list },
    },
  );
}

function rowOf(text: string): HTMLElement {
  const row = screen.getByText(text).closest("tr");
  if (!row) throw new Error(`No row for ${text}`);
  return row;
}

describe("AdminChatHistory", () => {
  it("lists past sessions with readable titles", async () => {
    renderPage({ items: [FIRST, SECOND], nextCursor: null } satisfies Page);

    expect(await screen.findByText("Votes")).toBeTruthy();
    expect(within(rowOf("Session #41")).getByText("Completed")).toBeTruthy();
    expect(within(rowOf("Session #41")).getByText("12")).toBeTruthy();
    expect(within(rowOf("Session #40")).getByText("General")).toBeTruthy();
    expect(within(rowOf("Session #40")).getByText("Failed")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("says when there is no past session", async () => {
    renderPage({ items: [], nextCursor: null } satisfies Page);

    expect(await screen.findByText("No past sessions yet.")).toBeTruthy();
  });

  it("offers a retry when the sessions cannot be loaded", async () => {
    renderPage(fails("SERVICE_UNAVAILABLE", "The assistant is offline"));

    expect(await screen.findByText("The assistant is offline")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
  });

  it("loads the next page from the cursor", async () => {
    const { user, backend } = renderPage((input: unknown) =>
      (input as ListInput).cursor
        ? ({ items: [OLDER], nextCursor: null } satisfies Page)
        : ({ items: [FIRST, SECOND], nextCursor: 40 } satisfies Page),
    );
    await screen.findByText("Votes");

    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText("Ban appeal summary")).toBeTruthy();
    expect(within(rowOf("Session #39")).getByText("abandoned")).toBeTruthy();
    expect(backend.inputsOf("admin.chat.sessions.list")).toEqual([
      { limit: 25, direction: "forward" },
      { limit: 25, cursor: 40, direction: "forward" },
    ]);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Load more" })).toBeNull(),
    );
  });

  it("keeps the loaded sessions when the next page fails", async () => {
    const { user } = renderPage((input: unknown) =>
      (input as ListInput).cursor
        ? fails("INTERNAL_SERVER_ERROR", "Next page failed")
        : ({ items: [FIRST], nextCursor: 41 } satisfies Page),
    );
    await screen.findByText("Votes");

    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText("Next page failed")).toBeTruthy();
    expect(screen.getByText("Votes")).toBeTruthy();
  });

  it("opens a session from its row", async () => {
    const { user } = renderPage({
      items: [FIRST],
      nextCursor: null,
    } satisfies Page);

    await user.click(await screen.findByText("Votes"));

    expect(screen.getByText("At /admin/tools/chat-history/41")).toBeTruthy();
  });
});
