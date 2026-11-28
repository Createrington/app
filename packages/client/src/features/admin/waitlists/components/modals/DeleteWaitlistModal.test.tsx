import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { DeleteWaitlistModal } from "@/features/admin/waitlists/components/modals/DeleteWaitlistModal";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Entry = RouterOutput["admin"]["waitlists"]["list"]["items"][number];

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

function deleteButton() {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "Delete Entry",
  });
}

describe("DeleteWaitlistModal", () => {
  it("needs a reason before it can delete", async () => {
    const { user } = renderWith(
      <DeleteWaitlistModal entry={ENTRY} onClose={vi.fn()} />,
      { user: ADMIN },
    );

    expect(deleteButton().disabled).toBe(true);
    await user.type(screen.getByLabelText("Reason for Deletion"), "   ");
    expect(deleteButton().disabled).toBe(true);
    await user.type(screen.getByLabelText("Reason for Deletion"), "spam");
    expect(deleteButton().disabled).toBe(false);
  });

  it("deletes with the trimmed reason after the admin types DELETE", async () => {
    const onClose = vi.fn();
    const { user, backend } = renderWith(
      <DeleteWaitlistModal entry={ENTRY} onClose={onClose} />,
      { answers: { "admin.waitlists.delete": undefined }, user: ADMIN },
    );

    await user.type(
      screen.getByLabelText("Reason for Deletion"),
      "  duplicate signup  ",
    );
    await user.click(deleteButton());

    const confirm = screen.getByRole<HTMLButtonElement>("button", {
      name: "Confirm",
    });
    expect(confirm.disabled).toBe(true);
    await user.type(screen.getByLabelText(/to confirm/), "DELETE");
    await user.click(confirm);

    expect(await screen.findByText("Waitlist entry deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.waitlists.delete")).toEqual([
      { id: 7, reason: "duplicate signup" },
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps the reason and reports a failed delete", async () => {
    const onClose = vi.fn();
    const { user } = renderWith(
      <DeleteWaitlistModal entry={ENTRY} onClose={onClose} />,
      {
        answers: { "admin.waitlists.delete": fails("NOT_FOUND", "Gone") },
        user: ADMIN,
      },
    );

    await user.type(screen.getByLabelText("Reason for Deletion"), "spam");
    await user.click(deleteButton());
    await user.type(screen.getByLabelText(/to confirm/), "DELETE");
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(
      await screen.findByText("Failed to delete waitlist entry"),
    ).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(
        screen.getByLabelText<HTMLInputElement>("Reason for Deletion").value,
      ).toBe("spam"),
    );
  });
});
