import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PackRow } from "@/features/structure-packs/components/hero/overlay/pack-row";
import type { PoolEntry, PoolMod } from "@/features/structure-packs/types";
import type { User } from "@/contexts/auth/types";
import { PLAYER, renderWith } from "@/test/render";

const MOD: PoolMod = {
  id: 1,
  packId: 7,
  curseforgeModId: 100,
  curseforgeFileId: 200,
  fileName: "glaciers-1.0.jar",
  modName: "Glaciers",
  modUrl: null,
  thumbnailUrl: null,
  createdAt: "2026-11-01T12:00:00.000Z",
};

function entry(mods: PoolMod[] = [MOD]): PoolEntry {
  return {
    pack: {
      id: 7,
      name: "Frozen Wastes",
      description: "Ice as far as the eye can see.",
      enabled: true,
      isActive: false,
      lastActivatedAt: null,
      installedFiles: null,
      deletedAt: null,
      createdAt: "2026-11-01T12:00:00.000Z",
      updatedAt: "2026-11-01T12:00:00.000Z",
      mods,
    },
    weight: 2.5,
    boostUnits: 4,
  };
}

interface RowOptions {
  user?: User | null;
  mods?: PoolMod[];
  myBoostUnits?: number;
  rotationPaused?: boolean;
  answers?: Record<string, unknown>;
}

function renderRow({
  user = PLAYER,
  mods = [MOD],
  myBoostUnits = 0,
  rotationPaused = false,
  answers = {},
}: RowOptions = {}) {
  return renderWith(
    <PackRow
      entry={entry(mods)}
      totalWeight={10}
      myBoostUnits={myBoostUnits}
      boostUnitPrice={50}
      rank={1}
      rotationPaused={rotationPaused}
    />,
    { user, answers },
  );
}

describe("PackRow", () => {
  it("shows the pack's share of the pool and its weight", () => {
    renderRow();

    expect(screen.getByRole("heading", { name: "Frozen Wastes" })).toBeTruthy();
    expect(screen.getByText("25")).toBeTruthy();
    expect(screen.getByText("w 2.50")).toBeTruthy();
    expect(screen.getByText("Leading")).toBeTruthy();
  });

  it("counts the player's own boosts", () => {
    renderRow({ myBoostUnits: 3 });

    expect(screen.getByText("+3 yours")).toBeTruthy();
  });

  it("asks a signed-out visitor to log in before boosting", async () => {
    const { user, auth } = renderRow({ user: null });

    await user.click(screen.getByRole("button", { name: "Log in to boost" }));

    expect(auth.login).toHaveBeenCalledOnce();
  });

  it("opens the boost dialog for a signed-in player", async () => {
    const { user } = renderRow({
      answers: { "user.account.balance": { balance: "500" } },
    });

    await user.click(screen.getByRole("button", { name: "Boost" }));

    expect(
      await screen.findByRole("heading", { name: "Boost “Frozen Wastes”" }),
    ).toBeTruthy();
  });

  it("turns boosting off while rotations are paused", () => {
    renderRow({ rotationPaused: true });

    expect(
      screen.getByRole("button", { name: "Rotations paused" }),
    ).toHaveProperty("disabled", true);
    expect(screen.queryByRole("button", { name: "Boost" })).toBeNull();
  });

  it("opens the mod list from inspect", async () => {
    const { user } = renderRow();

    await user.click(screen.getByRole("button", { name: "Inspect" }));

    expect(await screen.findByText("glaciers-1.0.jar")).toBeTruthy();
  });

  it("keeps inspect off for a pack without mods", () => {
    renderRow({ mods: [] });

    expect(screen.getByRole("button", { name: "Inspect" })).toHaveProperty(
      "disabled",
      true,
    );
  });
});
