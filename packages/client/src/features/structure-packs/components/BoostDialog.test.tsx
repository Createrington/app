import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { BoostDialog } from "@/features/structure-packs/components/BoostDialog";
import { fails } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

type Boost = RouterOutput["user"]["structurePacks"]["boost"];

const BOOST: Boost = {
  id: 1,
  discordId: PLAYER.discordId,
  packId: 7,
  units: 3,
  currencySpent: 150,
  createdAt: "2026-11-20T12:00:00.000Z",
};

function balance(amount: number) {
  return { balance: String(amount) };
}

function costOf(label: string) {
  return screen.getByText(label).nextElementSibling?.textContent;
}

function stepButtons() {
  return [
    screen.getByRole("button", { name: "Fewer units" }),
    screen.getByRole("button", { name: "More units" }),
  ];
}

function renderDialog(
  answers: Record<string, unknown>,
  onOpenChange = vi.fn(),
  user = PLAYER,
) {
  return {
    onOpenChange,
    ...renderWith(
      <BoostDialog
        open
        onOpenChange={onOpenChange}
        packId={7}
        packName="Frozen Wastes"
        boostUnitPrice={50}
      />,
      { user, answers },
    ),
  };
}

describe("BoostDialog", () => {
  it("prices one unit in dollars against the player's balance", async () => {
    renderDialog({ "user.account.balance": balance(1_000) });

    expect(
      screen.getByRole("heading", { name: "Boost “Frozen Wastes”" }),
    ).toBeTruthy();
    expect(costOf("Price per unit")).toBe("$50");
    expect(costOf("Total cost")).toBe("$50");
    await waitFor(() => expect(costOf("Your balance")).toBe("$1,000"));
  });

  it("raises and lowers the units within one and one hundred", async () => {
    const { user } = renderDialog({ "user.account.balance": balance(1_000) });
    const [less, more] = stepButtons();
    const units = screen.getByRole("spinbutton");

    expect(less).toHaveProperty("disabled", true);
    await user.click(more);
    await user.click(more);

    expect(units).toHaveProperty("value", "3");
    expect(costOf("Total cost")).toBe("$150");

    fireEvent.change(units, { target: { value: "500" } });
    fireEvent.blur(units);
    expect(units).toHaveProperty("value", "100");
    expect(more).toHaveProperty("disabled", true);

    fireEvent.change(units, { target: { value: "0" } });
    fireEvent.blur(units);
    expect(units).toHaveProperty("value", "1");
  });

  it("keeps the boost off when the player cannot afford it", async () => {
    renderDialog({ "user.account.balance": balance(120) });
    const units = screen.getByRole("spinbutton");
    const confirm = screen.getByRole("button", { name: "Confirm Boost" });

    await waitFor(() => expect(confirm).toHaveProperty("disabled", false));
    fireEvent.change(units, { target: { value: "3" } });

    expect(costOf("Total cost")).toBe("$150");
    expect(confirm).toHaveProperty("disabled", true);
  });

  it("lets the player clear the units and type a new count", async () => {
    const { user } = renderDialog({ "user.account.balance": balance(1_000) });
    const units = screen.getByRole("spinbutton");

    await user.clear(units);
    await user.type(units, "3");

    expect(units).toHaveProperty("value", "3");
  });

  it("boosts the pack with the chosen units and closes", async () => {
    const { user, backend, onOpenChange } = renderDialog({
      "user.account.balance": balance(1_000),
      "user.structurePacks.boost": BOOST,
    });
    fireEvent.change(screen.getByRole("spinbutton"), {
      target: { value: "3" },
    });
    const confirm = screen.getByRole("button", { name: "Confirm Boost" });
    await waitFor(() => expect(confirm).toHaveProperty("disabled", false));

    await user.click(confirm);

    expect(
      await screen.findByText('Boosted "Frozen Wastes" with 3 units'),
    ).toBeTruthy();
    expect(backend.inputsOf("user.structurePacks.boost")).toEqual([
      { packId: 7, units: 3 },
    ]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows the server's reason when the boost is refused", async () => {
    const { user, onOpenChange } = renderDialog({
      "user.account.balance": balance(1_000),
      "user.structurePacks.boost": fails("CONFLICT", "Rotation in progress"),
    });
    const confirm = screen.getByRole("button", { name: "Confirm Boost" });
    await waitFor(() => expect(confirm).toHaveProperty("disabled", false));

    await user.click(confirm);

    expect(await screen.findByText("Rotation in progress")).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("closes from the cancel button", async () => {
    const { user, onOpenChange } = renderDialog({
      "user.account.balance": balance(1_000),
    });

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("does not ask for a balance without a signed-in player", () => {
    const { backend } = renderWith(
      <BoostDialog
        open
        onOpenChange={vi.fn()}
        packId={7}
        packName="Frozen Wastes"
        boostUnitPrice={50}
      />,
      { user: null },
    );

    expect(costOf("Your balance")).toBe("$0");
    expect(
      screen.getByRole("button", { name: "Confirm Boost" }),
    ).toHaveProperty("disabled", true);
    expect(backend.routes()).toEqual([]);
  });
});
