import { screen } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { ChatHistoryDetail } from "@/features/admin/tools/chat-history/ChatHistoryDetail";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answer } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Transcript = RouterOutput["admin"]["chat"]["messages"]["list"];

const TRANSCRIPT: Transcript = {
  sessionActive: false,
  messages: [
    {
      id: 1,
      role: "user",
      content: "How many votes came in today?",
      createdAt: "2026-11-27T10:00:00.000Z",
    },
    {
      id: 2,
      role: "assistant",
      content: "Six votes arrived in the last day.",
      kind: "text",
      createdAt: "2026-11-27T10:00:05.000Z",
    },
  ],
};

function Where() {
  return <p>At {useLocation().pathname}</p>;
}

function renderDetail(messages: Answer, id = "41") {
  return renderWith(
    <Routes>
      <Route
        path="/admin/tools/chat-history/:sessionId"
        element={<ChatHistoryDetail />}
      />
      <Route path="*" element={<Where />} />
    </Routes>,
    {
      user: ADMIN,
      path: `/admin/tools/chat-history/${id}`,
      answers: { "admin.chat.messages.list": messages },
    },
  );
}

describe("ChatHistoryDetail", () => {
  it("shows the transcript of the session", async () => {
    const { backend } = renderDetail(TRANSCRIPT);

    expect(
      await screen.findByText("How many votes came in today?"),
    ).toBeTruthy();
    expect(screen.getByText("Six votes arrived in the last day.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Session #41" })).toBeTruthy();
    expect(backend.inputsOf("admin.chat.messages.list")).toEqual([
      { sessionId: 41 },
    ] satisfies RouterInput["admin"]["chat"]["messages"]["list"][]);
  });

  it("says when the session has no message", async () => {
    renderDetail({
      sessionActive: false,
      messages: [],
    } satisfies Transcript);

    expect(
      await screen.findByText("No messages in this session."),
    ).toBeTruthy();
  });

  it("offers a retry when the transcript cannot be loaded", async () => {
    renderDetail(fails("NOT_FOUND", "Session not found"));

    expect(await screen.findByText("Session not found")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
  });

  it("says the id is invalid without asking the server", async () => {
    const { backend } = renderDetail(TRANSCRIPT, "latest");

    expect(await screen.findByText("Invalid session id")).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });

  it("goes back to the history", async () => {
    const { user } = renderDetail(TRANSCRIPT);
    await screen.findByText("How many votes came in today?");

    await user.click(screen.getByRole("button", { name: "Back to history" }));

    expect(screen.getByText("At /admin/tools/chat-history")).toBeTruthy();
  });
});
