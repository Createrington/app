import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BalanceAdjustModal } from "@/features/admin/players/components/modals/balance-adjust-modal";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

function renderModal(answers: Record<string, unknown> = {}) {
  const onClose = vi.fn();
  const rendered = renderWith(
    <BalanceAdjustModal
      open
      onClose={onClose}
      playerId={UUID}
      playerName="Steve"
      currentBalance={100}
    />,
    { answers: { "admin.overlay.get": null, ...answers }, user: ADMIN },
  );
  return { ...rendered, onClose };
}

function amount() {
  return screen.getByRole<HTMLInputElement>("textbox", {
    name: /Amount to|New balance/,
  });
}

function reason() {
  return screen.getByRole("textbox", { name: "Reason" });
}

function submit(name: RegExp) {
  return screen.getByRole<HTMLButtonElement>("button", { name });
}

describe("BalanceAdjustModal", () => {
  it("adds dollars to the balance with a reason", async () => {
    const { user, backend, onClose } = renderModal({
      "admin.players.balance.adjust": undefined,
    });

    await user.type(amount(), "25.50");
    expect(screen.getByText("+$25.50")).toBeTruthy();
    expect(screen.getByText("$125.50")).toBeTruthy();
    expect(submit(/^Add \$25\.50/).disabled).toBe(true);

    await user.type(reason(), "  Refund for a crash  ");
    await user.click(submit(/^Add \$25\.50/));

    expect(await screen.findByText("Added $25.50 to Steve")).toBeTruthy();
    expect(backend.inputsOf("admin.players.balance.adjust")).toEqual([
      { id: UUID, mode: "add", amount: 25.5, reason: "Refund for a crash" },
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it("refuses to remove more than the player has", async () => {
    const { user } = renderModal();

    await user.click(screen.getByRole("tab", { name: "Remove" }));
    await user.type(amount(), "150");
    await user.type(reason(), "Duplicate payout");

    expect(screen.getByText("Steve only has $100")).toBeTruthy();
    expect(submit(/^Remove \$150/).disabled).toBe(true);
  });

  it("sets the balance to an exact amount", async () => {
    const { user, backend } = renderModal({
      "admin.players.balance.adjust": undefined,
    });

    await user.click(screen.getByRole("tab", { name: "Set" }));
    await user.type(amount(), "40");
    await user.type(reason(), "Season reset");

    expect(screen.getByText("-$60")).toBeTruthy();
    await user.click(submit(/^Set to \$40/));

    expect(await screen.findByText("Set Steve's balance to $40")).toBeTruthy();
    expect(backend.inputsOf("admin.players.balance.adjust")).toEqual([
      { id: UUID, mode: "set", amount: 40, reason: "Season reset" },
    ]);
  });

  it("will not set the balance to what it already is", async () => {
    const { user } = renderModal();

    await user.click(screen.getByRole("tab", { name: "Set" }));
    await user.type(amount(), "100");
    await user.type(reason(), "No change");

    expect(submit(/^Set to \$100/).disabled).toBe(true);
  });

  it("ignores characters that are not part of an amount", async () => {
    const { user } = renderModal();

    await user.type(amount(), "$1,2a.345");

    expect(amount().value).toBe("12.34");
  });

  it("stays open and shows the server error when the adjustment fails", async () => {
    const { user, onClose } = renderModal({
      "admin.players.balance.adjust": fails("CONFLICT", "Balance changed"),
    });

    await user.type(amount(), "5");
    await user.type(reason(), "Tip");
    await user.click(submit(/^Add \$5/));

    expect(await screen.findByText("Balance changed")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
