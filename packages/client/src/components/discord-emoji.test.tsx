import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DiscordEmoji } from "@/components/discord-emoji";
import { renderWith } from "@/test/render";

describe("DiscordEmoji", () => {
  it("shows a custom emoji as its image named after it", () => {
    renderWith(<DiscordEmoji value="<:wrench:123456789>" />);

    const image = screen.getByRole<HTMLImageElement>("img", {
      name: ":wrench:",
    });
    expect(image.src).toBe(
      "https://cdn.discordapp.com/emojis/123456789.webp?size=44&quality=lossless",
    );
  });

  it("loads an animated custom emoji as a gif", () => {
    renderWith(<DiscordEmoji value="<a:party:987654321>" />);

    const image = screen.getByRole<HTMLImageElement>("img", {
      name: ":party:",
    });
    expect(image.src).toContain("987654321.gif");
  });

  it("shows a unicode emoji as plain text", () => {
    renderWith(<DiscordEmoji value="🎉" />);

    expect(screen.getByText("🎉")).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("shows text that only looks like part of a custom emoji as it is", () => {
    renderWith(<DiscordEmoji value="<:wrench:123> extra" />);

    expect(screen.getByText("<:wrench:123> extra")).toBeTruthy();
  });
});
