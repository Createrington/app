import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ChatMessage } from "@createrington/shared/admin-chat";
import { MessageList } from "@/features/admin-chat/components/message-list";
import { ADMIN, renderWith } from "@/test/render";

function message(
  id: number,
  role: ChatMessage["role"],
  content: string,
): ChatMessage {
  return { id, role, content, createdAt: "2026-11-28T12:00:00.000Z" };
}

const CONVERSATION = [
  message(1, "user", "Who is online?"),
  message(2, "assistant", "Steve and Alex."),
  message(3, "assistant", "Both on the main server."),
];

function renderList(messages: ChatMessage[], awaitingReply = false) {
  return renderWith(
    <MessageList
      messages={messages}
      awaitingReply={awaitingReply}
      navigate={vi.fn()}
      layout="docked"
    />,
    { user: ADMIN },
  );
}

describe("MessageList", () => {
  it("shows the messages in order", () => {
    renderList(CONVERSATION);

    const texts = [
      "Who is online?",
      "Steve and Alex.",
      "Both on the main server.",
    ];
    const nodes = texts.map((text) => screen.getByText(text));
    for (let i = 1; i < nodes.length; i++) {
      expect(
        nodes[i - 1].compareDocumentPosition(nodes[i]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it("shows the assistant avatar once for replies sent back to back", () => {
    renderList(CONVERSATION);

    expect(screen.getAllByRole("img", { name: "Createrington" })).toHaveLength(
      1,
    );
  });

  it("shows the assistant typing while a reply is on its way", () => {
    renderList(CONVERSATION.slice(0, 1), true);

    expect(screen.getAllByRole("img", { name: "Createrington" })).toHaveLength(
      1,
    );
  });
});
