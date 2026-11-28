import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CommandDocs } from "@/features/admin/tools/command-docs/CommandDocs";
import type { RouterOutput } from "@/lib/trpc";
import { fails, type Answer } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Document = RouterOutput["admin"]["discordCommands"]["list"];
type Command = Document["commands"][number];

const BALANCE: Command = {
  name: "balance",
  description: "Show your balance in dollars",
  category: "user",
  defaultMemberPermissions: null,
  cooldown: { duration: 10, type: "user" },
  options: [
    {
      type: 6,
      name: "player",
      description: "Whose balance",
      required: true,
    },
    {
      type: 4,
      name: "days",
      description: "History window",
      min_value: 1,
      max_value: 30,
    },
    {
      type: 3,
      name: "format",
      description: "Output style",
      choices: [
        { name: "Short", value: "short" },
        { name: "Long", value: "long" },
      ],
    },
  ],
};

const BAN: Command = {
  name: "ban",
  description: "Ban a player",
  category: "admin",
  defaultMemberPermissions: "8",
  permissions: { requireAdmin: true },
  options: [
    { type: 1, name: "add", description: "Ban someone", options: [] },
    {
      type: 2,
      name: "appeal",
      description: "Appeals",
      options: [
        {
          type: 1,
          name: "accept",
          description: "Accept an appeal",
          options: [{ type: 3, name: "reason", description: "Why" }],
        },
      ],
    },
  ],
};

const SHUTDOWN: Command = {
  name: "shutdown",
  description: "Stop the bot",
  category: "admin",
  defaultMemberPermissions: "8",
  permissions: { requireOwner: true },
  options: [],
};

const PING: Command = {
  name: "ping",
  description: "Check the bot is alive",
  category: "public",
  defaultMemberPermissions: null,
  options: [],
};

const DOCUMENT: Document = {
  generatedAt: "2026-11-20T10:00:00.000Z",
  commands: [PING, BALANCE, BAN, SHUTDOWN],
};

function renderDocs(list: Answer = DOCUMENT) {
  return renderWith(<CommandDocs />, {
    user: ADMIN,
    answers: { "admin.discordCommands.list": list },
  });
}

function sectionTitles(): string[] {
  return screen
    .getAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent ?? "");
}

describe("CommandDocs", () => {
  it("groups commands by who may run them, owner first", async () => {
    renderDocs();

    expect(await screen.findByText(/4 commands registered/)).toBeTruthy();
    expect(sectionTitles()).toEqual([
      "Owner Commands",
      "Admin Commands",
      "User Commands",
      "Public Commands",
    ]);
    expect(screen.getByText("10s")).toBeTruthy();
  });

  it("offers a retry when the commands cannot be loaded", async () => {
    renderDocs(fails("INTERNAL_SERVER_ERROR", "boom"));

    expect(
      await screen.findByText("Failed to load the commands: boom"),
    ).toBeTruthy();
  });

  it("searches names and descriptions", async () => {
    const { user } = renderDocs();
    await screen.findByText("/ping");

    await user.type(
      screen.getByPlaceholderText("Search commands..."),
      "DOLLARS",
    );

    await waitFor(() => expect(sectionTitles()).toEqual(["User Commands"]));
    expect(screen.getByText("/balance")).toBeTruthy();
  });

  it("says when nothing matches the search", async () => {
    const { user } = renderDocs();
    await screen.findByText("/ping");

    await user.type(screen.getByPlaceholderText("Search commands..."), "zzz");

    expect(
      await screen.findByText("No commands match your search."),
    ).toBeTruthy();
  });

  it("filters by category and clears the filter on a second click", async () => {
    const { user } = renderDocs();
    await screen.findByText("/ping");

    await user.click(screen.getByRole("button", { name: "Admin (1)" }));
    expect(sectionTitles()).toEqual(["Admin Commands"]);
    await user.click(screen.getByRole("button", { name: "Admin (1)" }));

    expect(sectionTitles()).toHaveLength(4);
  });

  it("shows option types, ranges, required marks and choices", async () => {
    const { user } = renderDocs();

    await user.click(await screen.findByRole("button", { name: /\/balance/ }));

    expect(screen.getByText("User")).toBeTruthy();
    expect(screen.getByText("Integer (1–30)")).toBeTruthy();
    expect(screen.getByText("*")).toBeTruthy();
    expect(screen.getByText("(Short, Long)")).toBeTruthy();
  });

  it("shows subcommands and the subcommands of a group", async () => {
    const { user } = renderDocs();

    await user.click(await screen.findByRole("button", { name: /\/ban/ }));

    expect(screen.getByText("add")).toBeTruthy();
    expect(screen.getByText("appeal (group)")).toBeTruthy();
    expect(screen.getByText("appeal accept")).toBeTruthy();
    expect(screen.getByText("reason")).toBeTruthy();
  });

  it("says when no command document has been generated", async () => {
    renderDocs({ generatedAt: null, commands: [] } satisfies Document);

    expect(await screen.findByText("0 commands registered")).toBeTruthy();
    expect(screen.getByText("No commands match your search.")).toBeTruthy();
  });
});
