import { useState } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type {
  EmbedActionButton,
  EmbedLinkButton,
} from "@createrington/shared/api/embed";
import { ButtonsTab } from "@/features/admin/tools/embed-builder/components/form-panel/ButtonsTab";
import type { FocusTarget } from "@/features/admin/tools/embed-builder/focus";
import { DEFAULT_EMBED } from "@/features/admin/tools/embed-builder/payload";
import { ADMIN, renderWith } from "@/test/render";

const LINK: EmbedLinkButton = {
  label: "Site",
  url: "https://createrington.com",
};

const TICKET: EmbedActionButton = {
  label: "Ticket",
  emoji: "🎫",
  action: "create_thread",
  channelId: "555",
  threadName: "{username}'s ticket",
  threadMessage: "Hi {user}",
};

function renderButtons(
  buttons: EmbedLinkButton[] = [],
  actionButtons: EmbedActionButton[] = [],
) {
  const embed = {
    current: { ...DEFAULT_EMBED, buttons, actionButtons },
  };
  function Harness() {
    const [data, setData] = useState(embed.current);
    const [focused, setFocused] = useState<FocusTarget | null>(null);
    embed.current = data;
    return (
      <ButtonsTab
        data={data}
        set={(updates) => setData((prev) => ({ ...prev, ...updates }))}
        focused={focused}
        setFocused={setFocused}
      />
    );
  }
  return { ...renderWith(<Harness />, { user: ADMIN }), embed };
}

describe("ButtonsTab", () => {
  it("adds a link button from the empty state and focuses its label", async () => {
    const { user, embed } = renderButtons();
    expect(screen.getByText("No buttons yet")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Add link button" }));

    expect(embed.current.buttons).toEqual([{ label: "", url: "" }]);
    expect(document.activeElement).toBe(screen.getByPlaceholderText("Label"));
    expect(screen.getByText("1/5")).toBeTruthy();
  });

  it("adds an action button with a ready thread name and message", async () => {
    const { user, embed } = renderButtons();

    await user.click(screen.getByRole("button", { name: "Add action button" }));

    expect(embed.current.actionButtons).toEqual([
      {
        label: "",
        action: "create_thread",
        channelId: "",
        threadName: "{username}'s thread",
        threadMessage: "Hey {user}, this thread was created for you!",
      },
    ]);
    expect(screen.getByPlaceholderText("Channel ID")).toBeTruthy();
  });

  it("edits a link button's label and URL", async () => {
    const { user, embed } = renderButtons([{ label: "", url: "" }]);

    await user.type(screen.getByPlaceholderText("Label"), "Wiki");
    await user.type(
      screen.getByPlaceholderText("https://..."),
      "https://wiki.example",
    );

    expect(embed.current.buttons).toEqual([
      { label: "Wiki", url: "https://wiki.example" },
    ]);
  });

  it("edits where an action button opens its thread", async () => {
    const { user, embed } = renderButtons([], [{ ...TICKET, channelId: "" }]);

    await user.type(screen.getByPlaceholderText("Channel ID"), "777");

    expect(embed.current.actionButtons[0].channelId).toBe("777");
  });

  it("turns a link button into an action button, keeping its label", async () => {
    const { user, embed } = renderButtons([{ ...LINK, emoji: "🔗" }]);

    await user.click(screen.getByRole("tab", { name: "Action" }));

    expect(embed.current.buttons).toEqual([]);
    expect(embed.current.actionButtons).toEqual([
      {
        label: "Site",
        emoji: "🔗",
        action: "create_thread",
        channelId: "",
        threadName: "{username}'s thread",
        threadMessage: "Hey {user}!",
      },
    ]);
  });

  it("turns an action button into a link button without a URL", async () => {
    const { user, embed } = renderButtons([], [TICKET]);

    await user.click(screen.getByRole("tab", { name: "Link" }));

    expect(embed.current.actionButtons).toEqual([]);
    expect(embed.current.buttons).toEqual([
      { label: "Ticket", url: "", emoji: "🎫" },
    ]);
  });

  it("clears the emoji when its box is emptied", async () => {
    const { user, embed } = renderButtons([{ ...LINK, emoji: "🔗" }]);

    await user.clear(screen.getByPlaceholderText("🔗"));

    expect(embed.current.buttons).toEqual([LINK]);
  });

  it("deletes a button", async () => {
    const { user, embed } = renderButtons([LINK], [TICKET]);

    await user.click(screen.getAllByRole("button", { name: "Delete" })[1]);

    expect(embed.current.buttons).toEqual([LINK]);
    expect(embed.current.actionButtons).toEqual([]);
  });

  it("stops adding at Discord's five buttons across both kinds", () => {
    renderButtons([LINK, LINK, LINK], [TICKET, TICKET]);

    expect(screen.getByText("5/5")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Link" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("button", { name: "Action" })).toHaveProperty(
      "disabled",
      true,
    );
  });
});
