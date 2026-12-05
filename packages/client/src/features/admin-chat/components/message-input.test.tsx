import { useState } from "react";
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MessageInput } from "@/features/admin-chat/components/message-input";
import type { RouterOutput } from "@/lib/trpc";
import { ADMIN, renderWith } from "@/test/render";

type Repos = RouterOutput["admin"]["chat"]["repos"];

const REPOS: Repos = [
  {
    name: "app",
    fullName: "Createrington/app",
    description: "The website and Discord bots",
    htmlUrl: "https://gitea.matejhoz.com/Createrington/app",
    private: true,
  },
  {
    name: "launcher",
    fullName: "Createrington/launcher",
    description: "",
    htmlUrl: "https://gitea.matejhoz.com/Createrington/launcher",
    private: true,
  },
  {
    name: "core",
    fullName: "Createrington/core",
    description: "Server mod",
    htmlUrl: "https://gitea.matejhoz.com/Createrington/core",
    private: true,
  },
];

function Composer({
  onSubmit,
  sending = false,
  initial = "",
}: {
  onSubmit: (value: string) => void;
  sending?: boolean;
  initial?: string;
}) {
  const [value, setValue] = useState(initial);
  return (
    <MessageInput
      value={value}
      onChange={setValue}
      onSubmit={() => onSubmit(value)}
      sending={sending}
      layout="docked"
    />
  );
}

function renderInput(props: { sending?: boolean; initial?: string } = {}) {
  const onSubmit = vi.fn();
  const rendered = renderWith(<Composer onSubmit={onSubmit} {...props} />, {
    user: ADMIN,
    answers: { "admin.chat.repos": REPOS },
  });
  return { ...rendered, onSubmit, box: screen.getByRole("textbox") };
}

describe("MessageInput", () => {
  it("is ready to type into when it opens", () => {
    const { box } = renderInput();

    expect(document.activeElement).toBe(box);
  });

  it("sends on Enter and starts a new line on Shift+Enter", async () => {
    const { user, onSubmit, box } = renderInput();

    await user.type(box, "first line{Shift>}{Enter}{/Shift}second line");
    expect(onSubmit).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledWith("first line\nsecond line");
  });

  it("keeps the send button off until there is something to send", async () => {
    const { user, box } = renderInput();
    const send = screen.getByRole("button", { name: "Send message" });

    expect(send).toHaveProperty("disabled", true);
    await user.type(box, "   ");
    expect(send).toHaveProperty("disabled", true);
    await user.type(box, "hi");
    expect(send).toHaveProperty("disabled", false);
  });

  it("locks the box while a message is being sent", () => {
    const { box } = renderInput({ sending: true, initial: "Who is online?" });

    expect(box).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Send message" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("offers matching repositories after an @", async () => {
    const { user, box, backend } = renderInput();

    await user.type(box, "Check ");
    expect(backend.routes()).not.toContain("admin.chat.repos");
    await user.type(box, "@LA");

    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["launcher"]);
  });

  it("picks the highlighted repository with Enter instead of sending", async () => {
    const { user, box, onSubmit } = renderInput();

    await user.type(box, "Check @");
    await screen.findAllByRole("option");
    await user.keyboard("{ArrowDown}");
    expect(
      screen
        .getByRole("option", { name: /launcher/ })
        .getAttribute("aria-selected"),
    ).toBe("true");
    await user.keyboard("{Enter}");

    expect(onSubmit).not.toHaveBeenCalled();
    expect(box).toHaveProperty("value", "Check Createrington/launcher ");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("wraps around the list with the arrow keys", async () => {
    const { user, box } = renderInput();

    await user.type(box, "@");
    await screen.findAllByRole("option");
    await user.keyboard("{ArrowUp}");

    expect(
      screen
        .getByRole("option", { name: /core/ })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("puts a clicked repository in place of what was typed after the @", async () => {
    const { user, box } = renderInput();

    await user.type(box, "Bug in @co");
    await user.click(await screen.findByRole("option", { name: /core/ }));

    expect(box).toHaveProperty("value", "Bug in Createrington/core ");
  });

  it("closes the list with Escape and then sends on Enter", async () => {
    const { user, box, onSubmit } = renderInput();

    await user.type(box, "Ping @ap");
    await screen.findAllByRole("option");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledWith("Ping @ap");
  });

  it("does not offer repositories for an @ inside a word", async () => {
    const { user, box, backend } = renderInput();

    await user.type(box, "mail me at steve@cr");

    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(backend.routes()).not.toContain("admin.chat.repos");
  });
});
