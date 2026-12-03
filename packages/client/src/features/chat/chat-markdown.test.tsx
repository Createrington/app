import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatMarkdown } from "@/features/chat/chat-markdown";
import { renderWith } from "@/test/render";

describe("ChatMarkdown", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-28T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("writes Discord timestamps out as text", () => {
    const fiveMinutesAgo = Math.floor(Date.now() / 1000) - 300;

    renderWith(
      <ChatMarkdown>{`Restarted <t:${fiveMinutesAgo}:R>`}</ChatMarkdown>,
    );

    expect(screen.getByText("Restarted 5 minutes ago")).toBeTruthy();
  });

  it("opens links in a new tab", () => {
    renderWith(
      <ChatMarkdown>
        {
          "See [#rules](https://discord.com/channels/1/2) and [the map](https://map.createrington.com)"
        }
      </ChatMarkdown>,
    );

    for (const name of ["#rules", "the map"]) {
      const link = screen.getByRole("link", { name });
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("renders lists and quotes", () => {
    renderWith(<ChatMarkdown>{"> be nice\n\n- one\n- two"}</ChatMarkdown>);

    expect(screen.getByText("be nice")).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});
