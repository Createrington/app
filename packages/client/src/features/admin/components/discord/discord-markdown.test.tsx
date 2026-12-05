import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DiscordMarkdown } from "@/features/admin/components/discord/discord-markdown";
import { renderWith } from "@/test/render";

const RESOLVER = {
  channels: new Map([["111", "General Chat"]]),
  roles: new Map([["222", "Moderator"]]),
};

describe("DiscordMarkdown", () => {
  it("renders bold, italic, underline and strikethrough text", () => {
    renderWith(
      <DiscordMarkdown text="**loud** *soft* __under__ ~~gone~~ ***both***" />,
    );

    expect(screen.getByText("loud").closest("strong")).toBeTruthy();
    expect(screen.getByText("soft").closest("em")).toBeTruthy();
    expect(screen.getByText("under").closest("u")).toBeTruthy();
    expect(screen.getByText("gone").closest("s")).toBeTruthy();
    const both = screen.getByText("both");
    expect(both.closest("em")?.closest("strong")).toBeTruthy();
  });

  it("nests formatting inside bold text", () => {
    renderWith(<DiscordMarkdown text="**big *and* small**" />);

    expect(
      screen.getByText("and").closest("em")?.closest("strong"),
    ).toBeTruthy();
    expect(screen.getByText("big").closest("em")).toBeNull();
  });

  it("opens a link in a new tab", () => {
    renderWith(
      <DiscordMarkdown text="see [the wiki](https://example.com/wiki)" />,
    );

    const link = screen.getByRole("link", { name: "the wiki" });
    expect(link.getAttribute("href")).toBe("https://example.com/wiki");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("leaves a link without an http scheme as text", () => {
    renderWith(<DiscordMarkdown text="[bad](javascript:alert(1))" />);

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("[bad](javascript:alert(1))")).toBeTruthy();
  });

  it("names channel and role mentions it can resolve", () => {
    renderWith(
      <DiscordMarkdown
        text="go to <#111> and ping <@&222>"
        mentionResolver={RESOLVER}
      />,
    );

    expect(screen.getByText("#General Chat")).toBeTruthy();
    expect(screen.getByText("@Moderator")).toBeTruthy();
  });

  it("falls back to the id for mentions it cannot resolve", () => {
    renderWith(<DiscordMarkdown text="<#999> <@&888>" />);

    expect(screen.getByText("#999")).toBeTruthy();
    expect(screen.getByText("@888")).toBeTruthy();
  });

  it("shows a custom emoji as an image from the Discord CDN", () => {
    renderWith(<DiscordMarkdown text="hi <a:party_blob:123456>" />);

    const emoji = screen.getByRole("img", { name: ":party_blob:" });
    expect(emoji.getAttribute("src")).toBe(
      "https://cdn.discordapp.com/emojis/123456.gif?size=44&quality=lossless",
    );
  });

  it("renders inline code without formatting its content", () => {
    renderWith(<DiscordMarkdown text="run `**not bold**` now" />);

    const code = screen.getByText("**not bold**");
    expect(code.tagName).toBe("CODE");
  });

  it("renders a fenced code block line by line", () => {
    const { container } = renderWith(
      <DiscordMarkdown text={"```js\nconst a = 1;\n**x**\n```\nafter"} />,
    );

    expect(container.querySelector("pre")?.textContent).toBe(
      "const a = 1;\n**x**",
    );
    expect(screen.getByText("after")).toBeTruthy();
  });

  it("renders headings, quotes and lists", () => {
    renderWith(
      <DiscordMarkdown
        text={[
          "# Title",
          "> quoted line",
          "- first",
          "  - nested",
          "- second",
          "1. one",
          "2. two",
        ].join("\n")}
      />,
    );

    expect(screen.getByText("Title")).toBeTruthy();
    expect(screen.getByText("quoted line")).toBeTruthy();
    const lists = screen.getAllByRole("list");
    expect(lists.map((list) => list.tagName)).toEqual(["UL", "UL", "OL"]);
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(
      ["firstnested", "nested", "second", "one", "two"],
    );
  });

  describe("timestamps", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-11-28T12:00:00.000Z"));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("writes a relative timestamp in the past", () => {
      const unix = Date.parse("2026-11-28T09:00:00.000Z") / 1000;
      renderWith(<DiscordMarkdown text={`<t:${unix}:R>`} />);

      expect(screen.getByText("3 hours ago")).toBeTruthy();
    });

    it("writes a relative timestamp in the future", () => {
      const unix = Date.parse("2026-11-29T12:00:00.000Z") / 1000;
      renderWith(<DiscordMarkdown text={`<t:${unix}:R>`} />);

      expect(screen.getByText("in 1 day")).toBeTruthy();
    });

    it("uses the long date and time when no format is given", () => {
      const unix = Date.parse("2026-11-28T12:00:00.000Z") / 1000;
      renderWith(<DiscordMarkdown text={`<t:${unix}>`} />);

      expect(screen.getByText(/2026/)).toBeTruthy();
    });
  });
});
