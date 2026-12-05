import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { StructurePacks } from "@/features/structure-packs/structure-packs";
import { renderWith } from "@/test/render";

type RotationInfo = RouterOutput["public"]["structurePacks"]["rotationInfo"];
type Current = RouterOutput["public"]["structurePacks"]["current"];

const ROTATION: RotationInfo = {
  enabled: true,
  nextRotationAt: "2027-01-01T12:00:00.000Z",
  boostUnitPrice: 50,
  cycle: 4,
};

const CURRENT: Current = {
  id: 7,
  name: "Frozen Wastes",
  description: null,
  enabled: true,
  isActive: true,
  lastActivatedAt: null,
  installedFiles: null,
  deletedAt: null,
  createdAt: "2026-11-01T12:00:00.000Z",
  updatedAt: "2026-11-01T12:00:00.000Z",
  mods: [],
};

function answers(current: Current = CURRENT) {
  return {
    "public.structurePacks.current": current,
    "public.structurePacks.pool": [],
    "public.structurePacks.rotationInfo": ROTATION,
  };
}

function scrollDownTo(y: number) {
  Object.defineProperty(window, "scrollY", { value: y, configurable: true });
}

const scrollTo = vi
  .spyOn(window, "scrollTo")
  .mockImplementation(() => undefined);

beforeEach(() => {
  scrollTo.mockClear();
});

afterEach(() => {
  scrollDownTo(0);
});

describe("StructurePacks", () => {
  it("shows the hero above the active dimension", async () => {
    renderWith(<StructurePacks />, { answers: answers() });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Shape thenext world.",
    );
    expect(
      await screen.findByRole("heading", { name: "Frozen Wastes" }),
    ).toBeTruthy();
  });

  it("opens the voting portal from the hero", async () => {
    const { user } = renderWith(<StructurePacks />, { answers: answers() });

    await user.click(screen.getByRole("button", { name: "Vote & boost" }));

    expect(
      await screen.findByRole("button", { name: "Exit portal" }),
    ).toBeTruthy();
    expect(screen.getByText("Cycle 4")).toBeTruthy();
  });

  it("opens the portal right away from the empty dimension at the top", async () => {
    const { user } = renderWith(<StructurePacks />, {
      answers: answers(null),
    });

    await user.click(await screen.findByRole("button", { name: "View pool" }));

    expect(
      await screen.findByRole("button", { name: "Exit portal" }),
    ).toBeTruthy();
    expect(scrollTo).not.toHaveBeenCalledWith(
      expect.objectContaining({ behavior: "smooth" }),
    );
  });

  it("scrolls back up before opening the portal from further down", async () => {
    const { user } = renderWith(<StructurePacks />, {
      answers: answers(null),
    });
    scrollDownTo(600);

    await user.click(await screen.findByRole("button", { name: "View pool" }));

    expect(scrollTo).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: "smooth",
    });
    expect(screen.queryByRole("button", { name: "Exit portal" })).toBeNull();

    act(() => {
      window.dispatchEvent(new Event("scrollend"));
    });

    expect(
      await screen.findByRole("button", { name: "Exit portal" }),
    ).toBeTruthy();
  });
});
