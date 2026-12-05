import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantMarkdown } from "@/features/admin-chat/components/assistant-markdown";
import { renderWith } from "@/test/render";

function renderMarkdown(text: string) {
  const navigate = vi.fn();
  const rendered = renderWith(
    <AssistantMarkdown text={text} navigate={navigate} />,
  );
  return { ...rendered, navigate };
}

describe("AssistantMarkdown", () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, "innerText", {
      configurable: true,
      get(this: HTMLElement) {
        return this.textContent;
      },
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "innerText");
  });

  it("opens an outside link in a new tab", () => {
    renderMarkdown("See [the wiki](https://wiki.createrington.com/rules).");

    const link = screen.getByRole("link", { name: "the wiki" });
    expect(link.getAttribute("href")).toBe(
      "https://wiki.createrington.com/rules",
    );
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("moves to a page of the app without reloading it", async () => {
    const { user, navigate } = renderMarkdown(
      "Open [the player list](/admin/players).",
    );

    await user.click(screen.getByRole("link", { name: "the player list" }));

    expect(navigate).toHaveBeenCalledWith("/admin/players");
  });

  it("lets a ctrl-click open an app page in a new tab", async () => {
    const { user, navigate } = renderMarkdown(
      "Open [the player list](/admin/players).",
    );

    await user.keyboard("{Control>}");
    await user.click(screen.getByRole("link", { name: "the player list" }));
    await user.keyboard("{/Control}");

    expect(navigate).not.toHaveBeenCalled();
  });

  it("shows a link to another host without a scheme as plain text", () => {
    renderMarkdown("Try [this](//evil.example/login).");

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Try this.")).toBeTruthy();
  });

  it("renders tables", () => {
    renderMarkdown("| Player | Hours |\n| --- | --- |\n| Steve | 42 |");

    expect(screen.getByRole("columnheader", { name: "Player" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "42" })).toBeTruthy();
  });

  it("copies a code block", async () => {
    const { user } = renderMarkdown("```\npnpm db:migrate\n```");

    await user.click(screen.getByRole("button", { name: "Copy code" }));

    expect(await navigator.clipboard.readText()).toBe("pnpm db:migrate\n");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeTruthy();
  });
});
