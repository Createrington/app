import { useState } from "react";
import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { EmbedData } from "@createrington/shared/api/embed";
import type { RouterOutput } from "@/lib/trpc";
import { FormPanel } from "@/features/admin/tools/embed-builder/components/form-panel";
import type { FocusTarget } from "@/features/admin/tools/embed-builder/focus";
import { DEFAULT_EMBED } from "@/features/admin/tools/embed-builder/payload";
import { ADMIN, renderWith } from "@/test/render";

const LOOKUPS = {
  "admin.embeds.channels":
    [] satisfies RouterOutput["admin"]["embeds"]["channels"],
  "admin.embeds.roles": [] satisfies RouterOutput["admin"]["embeds"]["roles"],
  "admin.embeds.colors": [
    { name: "red", value: 0xff0000, hex: "#ff0000" },
  ] satisfies RouterOutput["admin"]["embeds"]["colors"],
};

function renderPanel(initial: Partial<EmbedData> = {}) {
  const embed = { current: { ...DEFAULT_EMBED, ...initial } };
  const focus: { set: (next: FocusTarget | null) => void } = {
    set: () => undefined,
  };
  function Harness() {
    const [data, setData] = useState(embed.current);
    const [focused, setFocused] = useState<FocusTarget | null>(null);
    embed.current = data;
    focus.set = setFocused;
    return (
      <FormPanel
        data={data}
        onChange={setData}
        focused={focused}
        setFocused={setFocused}
      />
    );
  }
  return {
    ...renderWith(<Harness />, { answers: LOOKUPS, user: ADMIN }),
    embed,
    focus,
  };
}

describe("FormPanel", () => {
  it("starts on the content tab and writes the title into the embed", async () => {
    const { user, embed } = renderPanel();

    await user.type(screen.getByPlaceholderText("Embed title"), "Rules");

    expect(embed.current.title).toBe("Rules");
  });

  it("clears the title back to nothing when it is emptied", async () => {
    const { user, embed } = renderPanel({ title: "R" });

    await user.clear(screen.getByPlaceholderText("Embed title"));

    expect(embed.current.title).toBeUndefined();
  });

  it("counts fields and buttons on their tabs", () => {
    renderPanel({
      fields: [{ name: "a", value: "b", inline: false }],
      buttons: [{ label: "x", url: "https://a.b" }],
      actionButtons: [
        {
          label: "t",
          action: "create_thread",
          channelId: "1",
          threadName: "n",
          threadMessage: "m",
        },
      ],
    });

    expect(screen.getByRole("button", { name: "Fields1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Buttons2" })).toBeTruthy();
  });

  it("jumps to the tab of the part picked in the preview", () => {
    const { focus } = renderPanel({ footer: "Bye" });

    act(() => focus.set("footer"));
    expect(document.activeElement).toBe(
      screen.getByPlaceholderText("Footer text"),
    );

    act(() => focus.set("thumbnailUrl"));
    expect(screen.getByText("Thumbnail (top-right)")).toBeTruthy();

    act(() => focus.set("title"));
    expect(document.activeElement).toBe(
      screen.getByPlaceholderText("Embed title"),
    );
  });

  it("adds and removes the author block", async () => {
    const { user, embed } = renderPanel();

    await user.click(screen.getByRole("button", { name: "Add author" }));
    await user.type(screen.getByPlaceholderText("Author name"), "Alex");
    expect(embed.current.author).toBe("Alex");

    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(embed.current.author).toBeUndefined();
    expect(screen.queryByPlaceholderText("Author name")).toBeNull();
  });

  it("sets the accent color from a typed hex code", async () => {
    const { user, embed } = renderPanel();

    await user.type(screen.getByPlaceholderText("5865F2"), "#ff00");
    expect(embed.current.color).toBeUndefined();
    await user.type(screen.getByPlaceholderText("5865F2"), "00");

    expect(embed.current.color).toBe(0xff0000);
  });

  it("picks a server color and unpicks it on a second click", async () => {
    const { user, embed } = renderPanel();
    const red = await screen.findByRole("button", { name: "red" });

    await user.click(red);
    expect(embed.current.color).toBe(0xff0000);
    expect(screen.getByPlaceholderText("5865F2")).toHaveProperty(
      "value",
      "FF0000",
    );

    await user.click(red);
    expect(embed.current.color).toBeUndefined();
  });

  it("removes the big image from the media tab", async () => {
    const { user, embed } = renderPanel({ imageUrl: "https://x.y/big.png" });

    await user.click(screen.getByRole("button", { name: "Media" }));
    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(embed.current.imageUrl).toBeUndefined();
  });

  it("switches the timestamp on from the footer tab", async () => {
    const { user, embed } = renderPanel();

    await user.click(screen.getByRole("button", { name: "Footer" }));
    await user.click(screen.getByRole("switch"));

    expect(embed.current.timestamp).toBe(true);
  });
});
