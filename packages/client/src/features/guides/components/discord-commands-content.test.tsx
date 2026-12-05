import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DiscordCommandsGroup } from "@/features/guides/components/discord-commands-content";
import type { RouterOutput } from "@/lib/trpc";
import { fails } from "@/test/backend";
import { renderWith } from "@/test/render";

type CommandList = RouterOutput["public"]["discordCommands"]["list"];

const SUBCOMMAND = 1;
const SUBCOMMAND_GROUP = 2;
const STRING = 3;

const COMMANDS: CommandList = {
  generatedAt: "2026-11-01T12:00:00.000Z",
  groups: [
    {
      name: "Economy",
      commands: [
        {
          name: "pay",
          description: "Send money to another player",
          category: "user",
          defaultMemberPermissions: null,
          cooldown: { duration: 90, type: "user" },
          options: [
            {
              type: STRING,
              name: "player",
              description: "Who gets the money",
              required: true,
            },
            { type: STRING, name: "note", description: "A short note" },
          ],
        },
        {
          name: "balance",
          description: "Check your balance",
          category: "user",
          defaultMemberPermissions: null,
          options: [],
        },
        {
          name: "bank",
          description: "Manage your bank account",
          category: "user",
          defaultMemberPermissions: null,
          options: [
            {
              type: SUBCOMMAND,
              name: "deposit",
              description: "Put money in",
              options: [
                {
                  type: STRING,
                  name: "amount",
                  description: "How much",
                  required: true,
                },
              ],
            },
            {
              type: SUBCOMMAND_GROUP,
              name: "loan",
              description: "Loans",
              options: [
                {
                  type: SUBCOMMAND,
                  name: "repay",
                  description: "Pay a loan back",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

describe("DiscordCommandsGroup", () => {
  it("writes the syntax with required and optional options", async () => {
    renderWith(<DiscordCommandsGroup group="Economy" />, {
      answers: { "public.discordCommands.list": COMMANDS },
    });

    expect(await screen.findByText("/pay <player> [note]")).toBeTruthy();
    expect(screen.getByText("/balance")).toBeTruthy();
    expect(screen.getByText("1m")).toBeTruthy();
    expect(screen.getByText(/Who gets the money$/)).toBeTruthy();
  });

  it("lists every subcommand, including those inside a group", async () => {
    renderWith(<DiscordCommandsGroup group="Economy" />, {
      answers: { "public.discordCommands.list": COMMANDS },
    });

    expect(await screen.findByText("/bank <subcommand>")).toBeTruthy();
    expect(screen.getByText("/bank deposit <amount>")).toBeTruthy();
    expect(screen.getByText("/bank loan repay")).toBeTruthy();
    expect(screen.getByText("Pay a loan back")).toBeTruthy();
  });

  it("says when a group has no commands", async () => {
    renderWith(<DiscordCommandsGroup group="Server" />, {
      answers: { "public.discordCommands.list": COMMANDS },
    });

    expect(await screen.findByText("No commands in this group.")).toBeTruthy();
  });

  it("shows a loading state and then a failure message", async () => {
    renderWith(<DiscordCommandsGroup group="Economy" />, {
      answers: { "public.discordCommands.list": fails("BAD_REQUEST") },
    });

    expect(
      screen.getByRole("status", { name: "Loading commands..." }),
    ).toBeTruthy();
    expect(
      await screen.findByText(
        "Failed to load commands. Please try again later.",
      ),
    ).toBeTruthy();
  });
});
