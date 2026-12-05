import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { OverlayBody } from "@/features/structure-packs/components/hero/overlay/overlay-body";
import type { PoolEntry } from "@/features/structure-packs/types";
import { deferred, fails } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

type RotationInfo = RouterOutput["public"]["structurePacks"]["rotationInfo"];
type Boosts = RouterOutput["user"]["structurePacks"]["myBoosts"];

function entry(id: number, name: string, weight: number): PoolEntry {
  return {
    pack: {
      id,
      name,
      description: null,
      enabled: true,
      isActive: false,
      lastActivatedAt: null,
      installedFiles: null,
      deletedAt: null,
      createdAt: "2026-11-01T12:00:00.000Z",
      updatedAt: "2026-11-01T12:00:00.000Z",
      mods: [],
    },
    weight,
    boostUnits: 0,
  };
}

const POOL = [entry(1, "Desert Ruins", 1), entry(2, "Frozen Wastes", 3)];

const ROTATION: RotationInfo = {
  enabled: true,
  nextRotationAt: "2026-12-01T12:00:00.000Z",
  boostUnitPrice: 75,
  cycle: 4,
};

const MY_BOOSTS: Boosts = [
  {
    id: 9,
    discordId: PLAYER.discordId,
    packId: 1,
    units: 2,
    currencySpent: 150,
    createdAt: "2026-11-20T12:00:00.000Z",
  },
];

function packNames() {
  return screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
}

describe("OverlayBody", () => {
  it("lists the pool with the heaviest pack first", async () => {
    renderWith(<OverlayBody />, {
      answers: {
        "public.structurePacks.pool": POOL,
        "public.structurePacks.rotationInfo": ROTATION,
      },
    });

    await screen.findByRole("heading", { name: "Frozen Wastes" });
    expect(packNames()).toEqual(["Frozen Wastes", "Desert Ruins"]);
  });

  it("marks the packs a signed-in player boosted", async () => {
    renderWith(<OverlayBody />, {
      user: PLAYER,
      answers: {
        "public.structurePacks.pool": POOL,
        "public.structurePacks.rotationInfo": ROTATION,
        "user.structurePacks.myBoosts": MY_BOOSTS,
      },
    });

    expect(await screen.findByText("+2 yours")).toBeTruthy();
  });

  it("does not ask for boosts without a signed-in player", async () => {
    const { backend } = renderWith(<OverlayBody />, {
      answers: {
        "public.structurePacks.pool": POOL,
        "public.structurePacks.rotationInfo": ROTATION,
      },
    });

    await screen.findByRole("heading", { name: "Frozen Wastes" });
    expect(backend.routes()).not.toContain("user.structurePacks.myBoosts");
    expect(
      screen.getAllByRole("button", { name: "Log in to boost" }),
    ).toHaveLength(2);
  });

  it("prices a boost with the configured unit price", async () => {
    const { user } = renderWith(<OverlayBody />, {
      user: PLAYER,
      answers: {
        "public.structurePacks.pool": POOL,
        "public.structurePacks.rotationInfo": ROTATION,
        "user.structurePacks.myBoosts": [],
        "user.account.balance": { balance: "500" },
      },
    });
    await screen.findByRole("heading", { name: "Frozen Wastes" });

    await user.click(screen.getAllByRole("button", { name: "Boost" })[0]);

    const price = await screen.findByText("Price per unit");
    expect(price.nextElementSibling?.textContent).toBe("$75");
  });

  it("pauses boosting on every pack when rotations are off", async () => {
    renderWith(<OverlayBody />, {
      answers: {
        "public.structurePacks.pool": POOL,
        "public.structurePacks.rotationInfo": { ...ROTATION, enabled: false },
      },
    });

    expect(
      await screen.findAllByRole("button", { name: "Rotations paused" }),
    ).toHaveLength(2);
  });

  it("shows no packs while the pool loads", () => {
    renderWith(<OverlayBody />, {
      answers: {
        "public.structurePacks.pool": deferred().promise,
        "public.structurePacks.rotationInfo": ROTATION,
      },
    });

    expect(screen.queryAllByRole("heading")).toHaveLength(0);
  });

  it("says when no packs are up for voting", async () => {
    renderWith(<OverlayBody />, {
      answers: {
        "public.structurePacks.pool": [],
        "public.structurePacks.rotationInfo": ROTATION,
      },
    });

    expect(
      await screen.findByText(
        "No dimensions are available for voting right now.",
      ),
    ).toBeTruthy();
  });

  it("offers a retry when the pool fails to load", async () => {
    const { user, backend } = renderWith(<OverlayBody />, {
      answers: {
        "public.structurePacks.pool": fails("INTERNAL_SERVER_ERROR"),
        "public.structurePacks.rotationInfo": ROTATION,
      },
    });

    expect(
      await screen.findByText("Couldn't load the dimensions."),
    ).toBeTruthy();
    backend.answer("public.structurePacks.pool", POOL);
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(
      await screen.findByRole("heading", { name: "Frozen Wastes" }),
    ).toBeTruthy();
  });
});
