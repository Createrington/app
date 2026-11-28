import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { WorkshopBansSection } from "@/features/admin/players/components/WorkshopBansSection";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Ban = RouterOutput["admin"]["workshops"]["bans"]["listForUser"][number];

const DISCORD_ID = "100000000000000001";

const GLOBAL: Ban = {
  id: 1,
  discordId: DISCORD_ID,
  workshopId: null,
  workshopName: null,
  banType: "permanent",
  reason: "Spam suggestions",
  bannedByDiscordId: "100000000000000002",
  bannedByUsername: "alex",
  bannedAt: "2026-11-01T10:00:00.000Z",
  expiresAt: null,
  unbanned: false,
  unbannedByDiscordId: null,
  unbannedByUsername: null,
  unbannedAt: null,
  unbanReason: null,
};

const LIFTED: Ban = {
  ...GLOBAL,
  id: 2,
  workshopId: 3,
  workshopName: "Season 4 Mods",
  banType: "temporary",
  reason: "Off-topic",
  expiresAt: "2026-12-01T10:00:00.000Z",
  unbanned: true,
  unbannedByUsername: "alex",
  unbannedAt: "2026-11-05T10:00:00.000Z",
  unbanReason: "apologised",
};

const RAN_OUT: Ban = {
  ...GLOBAL,
  id: 3,
  banType: "temporary",
  reason: "Duplicates",
  expiresAt: "2026-11-10T10:00:00.000Z",
};

function renderSection(answer: unknown) {
  return renderWith(
    <WorkshopBansSection discordId={DISCORD_ID} playerUsername="Steve" />,
    {
      answers: {
        "admin.workshops.bans.listForUser": answer,
        "admin.workshops.list": [],
      },
      user: ADMIN,
    },
  );
}

describe("WorkshopBansSection", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-28T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("says the player is free to suggest", async () => {
    const { backend } = renderSection([]);

    expect(
      await screen.findByText("Not blocked from suggesting."),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.bans.listForUser")).toEqual([
      { discordId: DISCORD_ID, includeInactive: true },
    ]);
  });

  it("splits active blocks from lifted and expired ones", async () => {
    renderSection([GLOBAL, LIFTED, RAN_OUT]);

    const active = (await screen.findByText("Spam suggestions")).parentElement!;
    expect(within(active).getByText("Every workshop")).toBeTruthy();
    expect(within(active).getByText("Permanent")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Lift" })).toHaveLength(1);

    const past = screen.getByText("Past Suggestion Blocks").parentElement!;
    expect(within(past).getByText("Lifted")).toBeTruthy();
    expect(within(past).getByText("Expired")).toBeTruthy();
    expect(within(past).getByText(/apologised/)).toBeTruthy();
  });

  it("opens the lift dialog for the active block", async () => {
    const { user } = renderSection([GLOBAL]);

    await user.click(await screen.findByRole("button", { name: "Lift" }));

    expect(
      screen.getByRole("dialog", { name: "Lift suggestion block" }),
    ).toBeTruthy();
    expect(screen.getByText("#1")).toBeTruthy();
  });

  it("opens the block dialog", async () => {
    const { user } = renderSection([]);

    await screen.findByText("Not blocked from suggesting.");
    await user.click(screen.getByRole("button", { name: "Block Suggestions" }));

    expect(
      await screen.findByRole("dialog", { name: "Block workshop suggestions" }),
    ).toBeTruthy();
  });

  it("shows the error when the blocks fail to load", async () => {
    renderSection(fails("INTERNAL_SERVER_ERROR", "DB down"));

    expect(
      await screen.findByText("Could not load suggestion blocks: DB down"),
    ).toBeTruthy();
  });
});
