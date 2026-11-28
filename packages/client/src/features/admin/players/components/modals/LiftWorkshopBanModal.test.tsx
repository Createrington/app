import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LiftWorkshopBanModal } from "@/features/admin/players/components/modals/LiftWorkshopBanModal";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

function confirmButton() {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Lift Block" });
}

describe("LiftWorkshopBanModal", () => {
  it("lifts the suggestion block with the trimmed reason", async () => {
    const onClose = vi.fn();
    const { user, backend } = renderWith(
      <LiftWorkshopBanModal banId={9} onClose={onClose} />,
      { answers: { "admin.workshops.bans.lift": undefined }, user: ADMIN },
    );

    expect(confirmButton().disabled).toBe(true);
    await user.type(screen.getByLabelText("Reason for Lifting"), " served ");
    await user.click(confirmButton());

    expect(await screen.findByText("Suggestion block lifted")).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.bans.lift")).toEqual([
      { banId: 9, reason: "served" },
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it("stays open when lifting fails", async () => {
    const onClose = vi.fn();
    const { user } = renderWith(
      <LiftWorkshopBanModal banId={9} onClose={onClose} />,
      {
        answers: { "admin.workshops.bans.lift": fails("NOT_FOUND", "No ban") },
        user: ADMIN,
      },
    );

    await user.type(screen.getByLabelText("Reason for Lifting"), "served");
    await user.click(confirmButton());

    expect(await screen.findByText("No ban")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
