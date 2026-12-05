import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { UnbanModal } from "@/features/admin/players/components/modals/unban-modal";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

function confirmButton() {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "Unban",
  });
}

describe("UnbanModal", () => {
  it("lifts the ban with the trimmed reason", async () => {
    const onClose = vi.fn();
    const { user, backend } = renderWith(
      <UnbanModal banId={4} onClose={onClose} />,
      { answers: { "admin.players.bans.unban": undefined }, user: ADMIN },
    );

    expect(screen.getByText("#4")).toBeTruthy();
    expect(confirmButton().disabled).toBe(true);
    await user.type(screen.getByLabelText("Reason"), " appeal accepted ");
    await user.click(confirmButton());

    expect(await screen.findByText("Ban lifted")).toBeTruthy();
    expect(backend.inputsOf("admin.players.bans.unban")).toEqual([
      { banId: 4, reason: "appeal accepted" },
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it("names the failure when the unban is refused", async () => {
    const onClose = vi.fn();
    const { user } = renderWith(<UnbanModal banId={4} onClose={onClose} />, {
      answers: {
        "admin.players.bans.unban": fails("CONFLICT", "Already lifted"),
      },
      user: ADMIN,
    });

    await user.type(screen.getByLabelText("Reason"), "appeal");
    await user.click(confirmButton());

    expect(await screen.findByText("Failed to unban player")).toBeTruthy();
    expect(screen.getByText("Already lifted")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
