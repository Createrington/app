import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { PromoteWaitlistModal } from "@/features/admin/waitlists/components/modals/promote-waitlist-modal";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Waitlists = RouterOutput["admin"]["waitlists"];
type Entry = Waitlists["list"]["items"][number];

const ENTRY: Entry = {
  id: 7,
  discordId: "300000000000000001",
  discordUsername: "newbie",
  status: "queued",
  joinedMinecraft: false,
  createdAt: "2026-11-01T10:00:00.000Z",
  queuedAt: "2026-11-01T10:00:00.000Z",
  promotedAt: null,
  promotedBy: null,
  registeredAt: null,
  expiredAt: null,
  verifyChannelId: null,
  waitingMessageId: null,
  adminMessageId: null,
};

function promoted(notified: boolean): Waitlists["promote"] {
  return { entry: { ...ENTRY, status: "promoted" }, notified };
}

describe("PromoteWaitlistModal", () => {
  it("promotes the entry and confirms the ping went out", async () => {
    const onClose = vi.fn();
    const { user, backend } = renderWith(
      <PromoteWaitlistModal entry={ENTRY} onClose={onClose} />,
      {
        answers: { "admin.waitlists.promote": promoted(true) },
        user: ADMIN,
      },
    );

    expect(screen.getByText("newbie")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Promote" }));

    expect(await screen.findByText("Waitlist entry promoted")).toBeTruthy();
    expect(backend.inputsOf("admin.waitlists.promote")).toEqual([{ id: 7 }]);
    expect(onClose).toHaveBeenCalled();
  });

  it("warns when the member could not be pinged", async () => {
    const { user } = renderWith(
      <PromoteWaitlistModal entry={ENTRY} onClose={vi.fn()} />,
      {
        answers: { "admin.waitlists.promote": promoted(false) },
        user: ADMIN,
      },
    );

    await user.click(screen.getByRole("button", { name: "Promote" }));

    expect(
      await screen.findByText(
        /Spot reserved, but the member couldn't be pinged/,
      ),
    ).toBeTruthy();
  });

  it("keeps the dialog open and shows the error when the promotion fails", async () => {
    const onClose = vi.fn();
    const { user } = renderWith(
      <PromoteWaitlistModal entry={ENTRY} onClose={onClose} />,
      {
        answers: {
          "admin.waitlists.promote": fails("CONFLICT", "Server is full"),
        },
        user: ADMIN,
      },
    );

    await user.click(screen.getByRole("button", { name: "Promote" }));

    expect(await screen.findByText("Server is full")).toBeTruthy();
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("renders nothing without an entry", () => {
    renderWith(<PromoteWaitlistModal entry={null} onClose={vi.fn()} />, {
      user: ADMIN,
    });

    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
