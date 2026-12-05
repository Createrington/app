import { useState } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { DiscordTextarea } from "@/features/admin/components/discord/discord-textarea";
import { ADMIN, renderWith } from "@/test/render";

type Embeds = RouterOutput["admin"]["embeds"];

const CHANNELS: Embeds["channels"] = [
  {
    category: "community",
    categoryId: "10",
    channels: [{ name: "generalChat", id: "111" }],
  },
];

const ROLES: Embeds["roles"] = [{ name: "moderator", id: "222" }];

const ANSWERS = {
  "admin.embeds.channels": CHANNELS,
  "admin.embeds.roles": ROLES,
};

function Field({ initial = "", max }: { initial?: string; max?: number }) {
  const [value, setValue] = useState(initial);
  return (
    <DiscordTextarea
      id="body"
      label="Body"
      value={value}
      onChange={setValue}
      max={max}
    />
  );
}

describe("DiscordTextarea", () => {
  it("previews the message with mentions named", async () => {
    renderWith(<Field initial="**Hi** <#111> <@&222>" />, {
      answers: ANSWERS,
      user: ADMIN,
    });

    expect(await screen.findByText("#General Chat")).toBeTruthy();
    expect(await screen.findByText("@Moderator")).toBeTruthy();
    expect(screen.getByText("Hi").closest("strong")).toBeTruthy();
  });

  it("counts characters against the limit as the admin types", async () => {
    const { user } = renderWith(<Field max={50} />, {
      answers: ANSWERS,
      user: ADMIN,
    });

    await user.type(screen.getByRole("textbox", { name: "Body" }), "hello");

    expect(screen.getByText("5/50")).toBeTruthy();
  });

  it("inserts a mention from the insert menu into the text", async () => {
    const { user } = renderWith(<Field />, {
      answers: ANSWERS,
      user: ADMIN,
    });

    await user.type(screen.getByRole("textbox", { name: "Body" }), "ping ");
    await user.click(screen.getByRole("button", { name: "Insert" }));
    await user.click(await screen.findByRole("button", { name: "Moderator" }));

    expect(
      screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Body" }).value,
    ).toBe("ping <@&222>");
  });
});
