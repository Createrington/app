import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { InsertMenu } from "@/features/admin/components/insert-menu";
import { ADMIN, renderWith } from "@/test/render";

type Embeds = RouterOutput["admin"]["embeds"];

const CHANNELS: Embeds["channels"] = [
  {
    category: "community",
    categoryId: "10",
    channels: [
      { name: "generalChat", id: "111" },
      { name: "memes", id: "112" },
    ],
  },
];

const ROLES: Embeds["roles"] = [{ name: "moderator", id: "222" }];

const ANSWERS = {
  "admin.embeds.channels": CHANNELS,
  "admin.embeds.roles": ROLES,
};

describe("InsertMenu", () => {
  it("inserts a picked channel and closes", async () => {
    const onInsert = vi.fn();
    const { user } = renderWith(<InsertMenu onInsert={onInsert} />, {
      answers: ANSWERS,
      user: ADMIN,
    });

    await user.click(screen.getByRole("button", { name: "Insert" }));
    await user.click(await screen.findByRole("button", { name: "Memes" }));

    expect(onInsert).toHaveBeenCalledWith("<#112>");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("inserts a picked role", async () => {
    const onInsert = vi.fn();
    const { user } = renderWith(<InsertMenu onInsert={onInsert} />, {
      answers: ANSWERS,
      user: ADMIN,
    });

    await user.click(screen.getByRole("button", { name: "Insert" }));
    await user.click(await screen.findByRole("button", { name: "Moderator" }));

    expect(onInsert).toHaveBeenCalledWith("<@&222>");
  });

  it("narrows channels and roles by the search", async () => {
    const { user } = renderWith(<InsertMenu onInsert={vi.fn()} />, {
      answers: ANSWERS,
      user: ADMIN,
    });

    await user.click(screen.getByRole("button", { name: "Insert" }));
    await screen.findByRole("button", { name: "Memes" });
    await user.type(
      screen.getByPlaceholderText("Search channels and roles…"),
      "general",
    );

    expect(screen.getByRole("button", { name: "General Chat" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Memes" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Moderator" })).toBeNull();

    await user.type(
      screen.getByPlaceholderText("Search channels and roles…"),
      "zzz",
    );

    expect(screen.getByText("No matches")).toBeTruthy();
  });

  it("inserts a timestamp for the chosen date in the chosen format", async () => {
    const onInsert = vi.fn();
    const { user } = renderWith(<InsertMenu onInsert={onInsert} />, {
      answers: ANSWERS,
      user: ADMIN,
    });

    await user.click(screen.getByRole("button", { name: "Insert" }));
    await user.click(screen.getByRole("button", { name: "Timestamp" }));
    const picker = document.querySelector<HTMLInputElement>(
      'input[type="datetime-local"]',
    );
    fireEvent.change(picker!, { target: { value: "2026-11-28T12:30" } });
    await user.click(screen.getByRole("button", { name: /^Relative/ }));

    const unix = Math.floor(new Date("2026-11-28T12:30").getTime() / 1000);
    expect(onInsert).toHaveBeenCalledWith(`<t:${unix}:R>`);
  });
});
