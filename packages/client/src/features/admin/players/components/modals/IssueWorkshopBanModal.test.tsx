import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { IssueWorkshopBanModal } from "@/features/admin/players/components/modals/IssueWorkshopBanModal";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Workshop = RouterOutput["admin"]["workshops"]["list"][number];

const DISCORD_ID = "100000000000000001";

const WORKSHOPS: Workshop[] = [
  {
    id: 3,
    name: "Season 4 Mods",
    slug: "season-4-mods",
    description: null,
    status: "open",
    gameVersion: "1.21.1",
    modLoaderType: 6,
    classId: 4471,
    baseModpackProjectId: null,
    modpackId: 4,
    maxModsPerUser: 3,
    maxUpvotesPerUser: 10,
    discordForumChannelId: null,
    createdBy: "100000000000000099",
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-01T10:00:00.000Z",
    modCount: 0,
  },
];

function renderModal(answers: Record<string, unknown>) {
  const onClose = vi.fn();
  const rendered = renderWith(
    <IssueWorkshopBanModal
      open
      onClose={onClose}
      discordId={DISCORD_ID}
      playerUsername="Steve"
    />,
    { answers, user: ADMIN },
  );
  return { ...rendered, onClose };
}

function blockButton() {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "Block Suggestions",
  });
}

describe("IssueWorkshopBanModal", () => {
  it("blocks every workshop for a week by default", async () => {
    const { user, backend, onClose } = renderModal({
      "admin.workshops.list": WORKSHOPS,
      "admin.workshops.bans.issue": undefined,
    });

    await user.type(screen.getByLabelText("Reason"), " spam ");
    await waitFor(() => expect(blockButton().disabled).toBe(false));
    await user.click(blockButton());

    expect(
      await screen.findByText("Steve can no longer submit suggestions"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.bans.issue")).toEqual([
      {
        discordId: DISCORD_ID,
        workshopId: null,
        reason: "spam",
        durationDays: 7,
      },
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it("blocks one workshop for good", async () => {
    const { user, backend } = renderModal({
      "admin.workshops.list": WORKSHOPS,
      "admin.workshops.bans.issue": undefined,
    });

    await waitFor(() =>
      expect(
        screen
          .getByRole("combobox", { name: "Scope" })
          .hasAttribute("disabled"),
      ).toBe(false),
    );
    await user.click(screen.getByRole("combobox", { name: "Scope" }));
    await user.click(
      await screen.findByRole("option", { name: "Season 4 Mods" }),
    );
    await user.click(screen.getByRole("combobox", { name: "Duration" }));
    await user.click(await screen.findByRole("option", { name: "Permanent" }));
    expect(screen.queryByRole("combobox", { name: "Length" })).toBeNull();
    await user.type(screen.getByLabelText("Reason"), "spam");
    await user.click(blockButton());

    await screen.findByText("Steve can no longer submit suggestions");
    expect(backend.inputsOf("admin.workshops.bans.issue")).toEqual([
      { discordId: DISCORD_ID, workshopId: 3, reason: "spam" },
    ]);
  });

  it("cannot block while the workshops fail to load", async () => {
    const { user } = renderModal({
      "admin.workshops.list": fails("INTERNAL_SERVER_ERROR", "DB down"),
    });

    expect(
      await screen.findByText("Could not load workshops: DB down"),
    ).toBeTruthy();
    await user.type(screen.getByLabelText("Reason"), "spam");
    expect(blockButton().disabled).toBe(true);
  });
});
