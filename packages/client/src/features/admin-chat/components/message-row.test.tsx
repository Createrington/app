import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type {
  ChatActionRecord,
  ChatMessage,
} from "@createrington/shared/admin-chat";
import { MessageRow } from "@/features/admin-chat/components/message-row";
import { ADMIN, renderWith } from "@/test/render";

const REPLY: ChatMessage = {
  id: 2,
  role: "assistant",
  content: "Steve is **online** right now.",
  createdAt: "2026-11-28T12:00:05.000Z",
};

const NAVIGATE_FENCE =
  'Here is the list.\n```action\n{"type":"navigate","path":"/admin/players","label":"Open players"}\n```';

function record(id: number, payload: unknown): ChatActionRecord {
  return {
    id,
    sessionId: 5,
    chatMessageId: 2,
    type: "navigate",
    payload,
    createdAt: "2026-11-28T12:00:06.000Z",
  };
}

function renderRow(message: ChatMessage) {
  const navigate = vi.fn();
  const rendered = renderWith(
    <MessageRow
      message={message}
      navigate={navigate}
      showAvatar
      isGroupStart
    />,
    { user: ADMIN },
  );
  return { ...rendered, navigate };
}

describe("MessageRow", () => {
  it("shows what the admin wrote as plain text", () => {
    renderRow({
      id: 1,
      role: "user",
      content: "Is **Steve** online?",
      createdAt: "2026-11-28T12:00:00.000Z",
    });

    expect(screen.getByText("Is **Steve** online?")).toBeTruthy();
  });

  it("renders the assistant reply as markdown", () => {
    renderRow(REPLY);

    expect(screen.getByText("online").tagName).toBe("STRONG");
    expect(screen.getByRole("img", { name: "Createrington" })).toBeTruthy();
  });

  it("turns an action block into a card and leaves it out of the text", () => {
    renderRow({ ...REPLY, content: NAVIGATE_FENCE });

    expect(screen.getByText("Here is the list.")).toBeTruthy();
    expect(screen.getByText("Open players")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apply" })).toBeTruthy();
  });

  it("leaves an action block alone while the reply is still being written", () => {
    renderRow({ ...REPLY, content: NAVIGATE_FENCE, kind: "streaming" });

    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Copy message" })).toBeNull();
  });

  it("shows a card for each saved action it can use", () => {
    renderRow({
      ...REPLY,
      actions: [
        record(1, {
          type: "navigate",
          path: "/admin/bans",
          label: "Open bans",
        }),
        record(2, { type: "navigate", path: "not-a-path" }),
      ],
    });

    expect(screen.getByText("Open bans")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Apply" })).toHaveLength(1);
  });

  it("still shows the reply when a saved action has a payload it cannot draw", () => {
    renderRow({
      ...REPLY,
      actions: [
        record(1, {
          type: "insert_embed",
          embed: { title: "Event", author: { name: "Steve" } },
        }),
        record(2, {
          type: "insert_components",
          components: [{ type: "container" }],
        }),
        record(3, {
          type: "navigate",
          path: "/admin/bans",
          label: "Open bans",
        }),
      ],
    });

    expect(screen.getByText("online").tagName).toBe("STRONG");
    expect(screen.getByText("Open bans")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Apply" })).toHaveLength(1);
  });

  it("copies the reply without its action blocks", async () => {
    const { user } = renderRow({ ...REPLY, content: NAVIGATE_FENCE });

    await user.click(screen.getByRole("button", { name: "Copy message" }));

    expect(await navigator.clipboard.readText()).toBe("Here is the list.");
    expect(await screen.findByText("Copied")).toBeTruthy();
  });

  it("offers no copy button on a progress note", () => {
    renderRow({ ...REPLY, content: "Looking up Steve...", kind: "progress" });

    expect(screen.getByText("Looking up Steve...")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy message" })).toBeNull();
  });
});
