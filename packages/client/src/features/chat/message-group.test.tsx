import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  MessageSource,
  type CachedMessage,
} from "@createrington/shared/socket";
import { MessageGroupComponent } from "@/features/chat/message-group";
import type { MessageGroup } from "@/features/chat/types";
import { renderWith } from "@/test/render";

function message(id: string, content: string, isBot = false): CachedMessage {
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
    createdAt: new Date().toISOString(),
    attachments: [],
    embeds: [],
    isBot,
    source: MessageSource.DISCORD,
  };
}

function group(source: MessageSource, messages: CachedMessage[]): MessageGroup {
  return {
    key: `steve::${source}`,
    displayName: "Steve",
    source,
    messages,
  };
}

const ANIMATION_END =
  "AnimationEvent" in window ? "animationend" : "webkitAnimationEnd";

function animationEnd(element: Element, animationName: string) {
  const event = new Event(ANIMATION_END, { bubbles: true });
  Object.defineProperty(event, "animationName", { value: animationName });
  fireEvent(element, event);
}

describe("MessageGroupComponent", () => {
  it("shows the author once above all their messages", () => {
    renderWith(
      <MessageGroupComponent
        group={group(MessageSource.DISCORD, [
          message("1", "first"),
          message("2", "second"),
        ])}
        tick={0}
        hasHighlight={false}
      />,
    );

    expect(screen.getAllByText("Steve")).toHaveLength(1);
    expect(screen.getByText("Discord")).toBeTruthy();
    expect(screen.getByText("first")).toBeTruthy();
    expect(screen.getByText("second")).toBeTruthy();
  });

  it("marks a Discord bot but not a Minecraft relay", () => {
    const { unmount } = renderWith(
      <MessageGroupComponent
        group={group(MessageSource.DISCORD, [message("1", "beep", true)])}
        tick={0}
        hasHighlight={false}
      />,
    );
    expect(screen.getByText("Bot")).toBeTruthy();
    unmount();

    renderWith(
      <MessageGroupComponent
        group={group(MessageSource.MINECRAFT, [message("1", "hi", true)])}
        tick={0}
        hasHighlight={false}
      />,
    );

    expect(screen.queryByText("Bot")).toBeNull();
  });

  it("puts a divider before a group from another place", () => {
    renderWith(
      <MessageGroupComponent
        group={group(MessageSource.MINECRAFT, [message("1", "hi")])}
        prevSource={MessageSource.DISCORD}
        tick={0}
        hasHighlight={false}
      />,
    );

    expect(screen.getAllByText("Minecraft")).toHaveLength(2);
  });

  it("reports its messages once the highlight has faded", () => {
    const onHighlightEnd = vi.fn();
    renderWith(
      <MessageGroupComponent
        group={group(MessageSource.DISCORD, [
          message("1", "first"),
          message("2", "second"),
        ])}
        tick={0}
        hasHighlight
        onHighlightEnd={onHighlightEnd}
      />,
    );

    animationEnd(screen.getByText("first"), "fade-in");
    expect(onHighlightEnd).not.toHaveBeenCalled();
    animationEnd(screen.getByText("first"), "highlight-bg");

    expect(onHighlightEnd).toHaveBeenCalledWith(["1", "2"]);
  });
});
