import { createRef } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { PacksHero } from "@/features/structure-packs/components/hero/packs-hero";
import type { PoolEntry } from "@/features/structure-packs/types";
import { deferred, fails } from "@/test/backend";
import { renderWith } from "@/test/render";

type RotationInfo = RouterOutput["public"]["structurePacks"]["rotationInfo"];

function entry(
  id: number,
  name: string,
  weight: number,
  boostUnits: number,
): PoolEntry {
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
    boostUnits,
  };
}

const POOL = [entry(1, "Desert Ruins", 1, 2), entry(2, "Frozen Wastes", 3, 5)];

const ROTATION: RotationInfo = {
  enabled: true,
  nextRotationAt: new Date(Date.now() + 2 * 3_600_000 + 60_000).toISOString(),
  boostUnitPrice: 50,
  cycle: 4,
};

function statValue(label: string) {
  return screen.getByText(label).nextElementSibling?.textContent;
}

function renderHero(answers: Record<string, unknown>) {
  const onEnterPortal = vi.fn();
  const activePackRef = { current: document.createElement("section") };
  const scrollIntoView = vi.spyOn(activePackRef.current, "scrollIntoView");
  const rendered = renderWith(
    <PacksHero
      ref={createRef()}
      activePackRef={activePackRef}
      onEnterPortal={onEnterPortal}
      portalHidden={false}
    />,
    { answers },
  );
  return { ...rendered, onEnterPortal, scrollIntoView };
}

describe("PacksHero", () => {
  it("sums up the pool and the boosts spent this cycle", async () => {
    renderHero({
      "public.structurePacks.pool": POOL,
      "public.structurePacks.rotationInfo": ROTATION,
    });

    expect(await screen.findByText("2 themed")).toBeTruthy();
    expect(statValue("Boosts spent")).toBe("7 this cycle");
    expect(statValue("Next rotation")).toMatch(/^2h \dm$/);
  });

  it("puts the heaviest pack at the top of the vote with its share", async () => {
    renderHero({
      "public.structurePacks.pool": POOL,
      "public.structurePacks.rotationInfo": ROTATION,
    });

    const names = await screen.findAllByText(/^(Frozen Wastes|Desert Ruins)$/);
    expect(names.map((name) => name.textContent)).toEqual([
      "Frozen Wastes",
      "Frozen Wastes",
      "Desert Ruins",
    ]);
    expect(names[0].nextElementSibling?.textContent).toBe("75%");
    expect(screen.getByText("25%")).toBeTruthy();
  });

  it("says the rotation is paused when rotations are off", async () => {
    renderHero({
      "public.structurePacks.pool": POOL,
      "public.structurePacks.rotationInfo": {
        ...ROTATION,
        enabled: false,
        nextRotationAt: null,
      },
    });

    expect(await screen.findByText("Paused")).toBeTruthy();
  });

  it("says the vote could not be loaded when the pool fails", async () => {
    renderHero({
      "public.structurePacks.pool": fails("INTERNAL_SERVER_ERROR"),
      "public.structurePacks.rotationInfo": ROTATION,
    });

    expect(
      await screen.findByText("Couldn't load the vote right now."),
    ).toBeTruthy();
    expect(statValue("Dimensions in pool")).toBe("–");
  });

  it("waits for the pool before counting it", () => {
    renderHero({
      "public.structurePacks.pool": deferred().promise,
      "public.structurePacks.rotationInfo": ROTATION,
    });

    expect(statValue("Dimensions in pool")).toBe("");
  });

  it("enters the portal from the vote button", async () => {
    const { user, onEnterPortal } = renderHero({
      "public.structurePacks.pool": POOL,
      "public.structurePacks.rotationInfo": ROTATION,
    });

    await user.click(screen.getByRole("button", { name: "Vote & boost" }));

    expect(onEnterPortal).toHaveBeenCalledOnce();
    const getRect = onEnterPortal.mock.calls[0][0] as () => DOMRect;
    expect(getRect()).toBeInstanceOf(DOMRect);
  });

  it("enters the portal from the keyboard", async () => {
    const { user, onEnterPortal } = renderHero({
      "public.structurePacks.pool": POOL,
      "public.structurePacks.rotationInfo": ROTATION,
    });

    screen
      .getByRole("button", { name: "Enter portal to vote for next rotation" })
      .focus();
    await user.keyboard("{Enter}");

    expect(onEnterPortal).toHaveBeenCalledOnce();
  });

  it("scrolls to the active pack", async () => {
    const { user, scrollIntoView } = renderHero({
      "public.structurePacks.pool": POOL,
      "public.structurePacks.rotationInfo": ROTATION,
    });

    await user.click(screen.getByRole("button", { name: "Active pack" }));

    expect(scrollIntoView).toHaveBeenCalledOnce();
  });
});
