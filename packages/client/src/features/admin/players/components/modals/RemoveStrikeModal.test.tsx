import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RemoveStrikeModal } from "@/features/admin/players/components/modals/RemoveStrikeModal";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

function confirmButton() {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "Remove Strike",
  });
}

describe("RemoveStrikeModal", () => {
  it("removes the strike with the trimmed reason", async () => {
    const onClose = vi.fn();
    const { user, backend } = renderWith(
      <RemoveStrikeModal strikeId={12} onClose={onClose} playerId={UUID} />,
      { answers: { "admin.players.strikes.delete": undefined }, user: ADMIN },
    );

    expect(confirmButton().disabled).toBe(true);
    await user.type(screen.getByLabelText("Reason"), "  issued by mistake ");
    await user.click(confirmButton());

    expect(await screen.findByText("Strike removed")).toBeTruthy();
    expect(backend.inputsOf("admin.players.strikes.delete")).toEqual([
      { id: UUID, strikeId: 12, reason: "issued by mistake" },
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps the dialog open when the removal fails", async () => {
    const onClose = vi.fn();
    const { user } = renderWith(
      <RemoveStrikeModal strikeId={12} onClose={onClose} playerId={UUID} />,
      {
        answers: {
          "admin.players.strikes.delete": fails(
            "NOT_FOUND",
            "Strike not found",
          ),
        },
        user: ADMIN,
      },
    );

    await user.type(screen.getByLabelText("Reason"), "mistake");
    await user.click(confirmButton());

    expect(await screen.findByText("Strike not found")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("is closed without a strike", () => {
    renderWith(
      <RemoveStrikeModal strikeId={null} onClose={vi.fn()} playerId={UUID} />,
      { user: ADMIN },
    );

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
