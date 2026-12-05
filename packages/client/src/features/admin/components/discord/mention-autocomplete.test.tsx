import { useRef, useState } from "react";
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { MentionAutocomplete } from "@/features/admin/components/discord/mention-autocomplete";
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

const ROLES: Embeds["roles"] = [
  { name: "moderator", id: "222" },
  { name: "member", id: "223" },
];

const EMOJIS: Embeds["emojis"] = [
  {
    key: "party",
    name: "party",
    id: "333",
    animated: false,
    url: "https://cdn.example/333.webp",
  },
];

function Editor({
  initial = "",
  emojiOnly,
}: {
  initial?: string;
  emojiOnly?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState(initial);
  return (
    <div>
      <textarea
        aria-label="Message"
        ref={ref}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <MentionAutocomplete
        inputRef={ref}
        value={value}
        onChange={setValue}
        emojiOnly={emojiOnly}
      />
    </div>
  );
}

const ANSWERS = {
  "admin.embeds.channels": CHANNELS,
  "admin.embeds.roles": ROLES,
  "admin.embeds.emojis": EMOJIS,
};

function message() {
  return screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
}

describe("MentionAutocomplete", () => {
  it("suggests channels after a hash and inserts the picked one", async () => {
    const { user } = renderWith(<Editor />, { answers: ANSWERS, user: ADMIN });

    await user.type(message(), "see #mem");
    await user.click(await screen.findByRole("option", { name: "Memes" }));

    expect(message().value).toBe("see <#112> ");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("offers everyone and here before roles after an at sign", async () => {
    const { user } = renderWith(<Editor />, { answers: ANSWERS, user: ADMIN });

    await user.type(message(), "@");

    await screen.findByRole("option", { name: "Moderator" });
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["@everyone", "@here", "Moderator", "Member"]);
  });

  it("moves the highlight with the arrow keys and picks with enter", async () => {
    const { user } = renderWith(<Editor />, { answers: ANSWERS, user: ADMIN });

    await user.type(message(), "@m");
    await screen.findByRole("option", { name: "Member" });
    await user.keyboard("{ArrowDown}");

    expect(
      screen
        .getByRole("option", { name: "Member" })
        .getAttribute("aria-selected"),
    ).toBe("true");

    await user.keyboard("{Enter}");

    expect(message().value).toBe("<@&223> ");
  });

  it("wraps the highlight from the first option to the last", async () => {
    const { user } = renderWith(<Editor />, { answers: ANSWERS, user: ADMIN });

    await user.type(message(), "@m");
    await screen.findByRole("option", { name: "Member" });
    await user.keyboard("{ArrowUp}");

    expect(
      screen
        .getByRole("option", { name: "Member" })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("closes on escape and stays closed until the text changes", async () => {
    const { user } = renderWith(<Editor />, { answers: ANSWERS, user: ADMIN });

    await user.type(message(), "#");
    await screen.findByRole("listbox");
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("listbox")).toBeNull();

    await user.type(message(), "g");

    expect(await screen.findByRole("option", { name: "General Chat" }));
  });

  it("does not open for a trigger in the middle of a word", async () => {
    const { user, backend } = renderWith(<Editor />, {
      answers: ANSWERS,
      user: ADMIN,
    });

    await user.type(message(), "mail@host");

    expect(screen.queryByRole("listbox")).toBeNull();
    expect(backend.routes()).toEqual([]);
  });

  it("only offers emojis in emoji mode and inserts them without a space", async () => {
    const { user, backend } = renderWith(<Editor emojiOnly />, {
      answers: ANSWERS,
      user: ADMIN,
    });

    await user.type(message(), "@");
    expect(screen.queryByRole("listbox")).toBeNull();

    await user.clear(message());
    await user.type(message(), "pay :par");
    await user.click(await screen.findByRole("option", { name: ":party:" }));

    expect(message().value).toBe("pay <:party:333>");
    await waitFor(() =>
      expect(backend.routes()).toEqual(["admin.embeds.emojis"]),
    );
  });

  it("stays closed when nothing matches", async () => {
    const { user, backend } = renderWith(<Editor />, {
      answers: ANSWERS,
      user: ADMIN,
    });

    await user.type(message(), "#zzz");

    await waitFor(() =>
      expect(backend.routes()).toContain("admin.embeds.channels"),
    );
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});
