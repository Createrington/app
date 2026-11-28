import { describe, expect, it } from "vitest";
import type { ChatMessage } from "@createrington/shared/admin-chat";
import { useUnreadTracker } from "@/features/admin-chat/hooks/use-unread-tracker";
import { renderHookWith } from "@/test/render";

function message(id: number, role: ChatMessage["role"]): ChatMessage {
  return {
    id,
    role,
    content: `message ${id}`,
    createdAt: "2026-11-28T12:00:00.000Z",
  };
}

function track(initial: { messages: ChatMessage[]; open: boolean }) {
  let state = initial;
  const rendered = renderHookWith(() =>
    useUnreadTracker(state.messages, state.open),
  );
  return {
    ...rendered,
    update(next: Partial<typeof state>) {
      state = { ...state, ...next };
      rendered.rerender();
    },
  };
}

describe("useUnreadTracker", () => {
  it("marks a reply that arrives while the chat is closed as unread", () => {
    const { result, update } = track({
      messages: [message(1, "user")],
      open: false,
    });
    expect(result.current).toBe(false);

    update({ messages: [message(1, "user"), message(2, "assistant")] });

    expect(result.current).toBe(true);
  });

  it("clears the mark once the chat is opened and stays clear after closing it", () => {
    const { result, update } = track({
      messages: [message(2, "assistant")],
      open: false,
    });
    expect(result.current).toBe(true);

    update({ open: true });
    expect(result.current).toBe(false);
    update({ open: false });

    expect(result.current).toBe(false);
  });

  it("ignores the admin's own messages", () => {
    const { result, update } = track({ messages: [], open: true });
    update({ open: false });

    update({ messages: [message(3, "user")] });

    expect(result.current).toBe(false);
  });
});
