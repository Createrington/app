import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { ActivePack } from "@/features/structure-packs/components/active-pack";
import { deferred, fails } from "@/test/backend";
import { renderWith } from "@/test/render";

type Current = NonNullable<RouterOutput["public"]["structurePacks"]["current"]>;
type RotationInfo = RouterOutput["public"]["structurePacks"]["rotationInfo"];

const TWO_HOURS_AGO = new Date(Date.now() - (2 * 60 + 5) * 60_000);

const PACK: Current = {
  id: 7,
  name: "Frozen Wastes",
  description: "Ice as far as the eye can see.",
  enabled: true,
  isActive: true,
  lastActivatedAt: TWO_HOURS_AGO.toISOString(),
  installedFiles: null,
  deletedAt: null,
  createdAt: "2026-11-01T12:00:00.000Z",
  updatedAt: "2026-11-01T12:00:00.000Z",
  mods: [
    {
      id: 1,
      packId: 7,
      curseforgeModId: 100,
      curseforgeFileId: 200,
      fileName: "glaciers-1.0.jar",
      modName: "Glaciers",
      modUrl: "https://www.curseforge.com/minecraft/mc-mods/glaciers",
      thumbnailUrl: null,
      createdAt: "2026-11-01T12:00:00.000Z",
    },
    {
      id: 2,
      packId: 7,
      curseforgeModId: 101,
      curseforgeFileId: 201,
      fileName: "snowdrift-2.1.jar",
      modName: "Snowdrift",
      modUrl: null,
      thumbnailUrl: null,
      createdAt: "2026-11-01T12:00:00.000Z",
    },
  ],
};

const RUNNING: RotationInfo = {
  enabled: true,
  nextRotationAt: new Date(Date.now() + 3 * 86_400_000 + 60_000).toISOString(),
  boostUnitPrice: 50,
  cycle: 4,
};

const PAUSED: RotationInfo = {
  ...RUNNING,
  enabled: false,
  nextRotationAt: null,
};

function statValue(label: string) {
  return screen.getByText(label).nextElementSibling?.textContent;
}

describe("ActivePack", () => {
  it("shows a skeleton under the heading while the pack loads", () => {
    renderWith(<ActivePack />, {
      answers: {
        "public.structurePacks.current": deferred().promise,
        "public.structurePacks.rotationInfo": RUNNING,
      },
    });

    expect(
      screen.getByRole("heading", { name: "Active Dimension" }),
    ).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Frozen Wastes" })).toBeNull();
  });

  it("offers a retry when the active pack fails to load", async () => {
    const { user, backend } = renderWith(<ActivePack />, {
      answers: {
        "public.structurePacks.current": fails("INTERNAL_SERVER_ERROR"),
        "public.structurePacks.rotationInfo": RUNNING,
      },
    });

    expect(
      await screen.findByText("Couldn't load the active dimension."),
    ).toBeTruthy();
    backend.answer("public.structurePacks.current", PACK);
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(
      await screen.findByRole("heading", { name: "Frozen Wastes" }),
    ).toBeTruthy();
  });

  it("names the pack with its padded dimension number and mods", async () => {
    renderWith(<ActivePack />, {
      answers: {
        "public.structurePacks.current": PACK,
        "public.structurePacks.rotationInfo": RUNNING,
      },
    });

    expect(
      await screen.findByRole("heading", { name: "Frozen Wastes" }),
    ).toBeTruthy();
    expect(screen.getByText("dim 007")).toBeTruthy();
    expect(screen.getByText("Ice as far as the eye can see.")).toBeTruthy();
    expect(statValue("Mods loaded")).toBe("2");
    expect(screen.getByText("2 items")).toBeTruthy();
  });

  it("links a mod to its page only when it has one", async () => {
    renderWith(<ActivePack />, {
      answers: {
        "public.structurePacks.current": PACK,
        "public.structurePacks.rotationInfo": RUNNING,
      },
    });

    const link = await screen.findByRole("link", { name: "Glaciers" });
    expect(link.getAttribute("href")).toBe(
      "https://www.curseforge.com/minecraft/mc-mods/glaciers",
    );
    expect(screen.getByText("Snowdrift").closest("a")).toBeNull();
  });

  it("says how long ago the pack rotated in and when it rotates out", async () => {
    renderWith(<ActivePack />, {
      answers: {
        "public.structurePacks.current": PACK,
        "public.structurePacks.rotationInfo": RUNNING,
      },
    });
    await screen.findByRole("heading", { name: "Frozen Wastes" });

    expect(statValue("Rotated in")).toBe("2h 5m ago");
    expect(await screen.findByText(/^3d 0h \dm$/)).toBeTruthy();
  });

  it("says the rotation is paused when rotations are off", async () => {
    renderWith(<ActivePack />, {
      answers: {
        "public.structurePacks.current": { ...PACK, lastActivatedAt: null },
        "public.structurePacks.rotationInfo": PAUSED,
      },
    });

    expect(await screen.findByText("Paused")).toBeTruthy();
    expect(statValue("Rotated in")).toBe("–");
  });

  it("says no mods are loaded for an empty pack", async () => {
    renderWith(<ActivePack />, {
      answers: {
        "public.structurePacks.current": { ...PACK, mods: [] },
        "public.structurePacks.rotationInfo": RUNNING,
      },
    });

    expect(await screen.findByText("No mods loaded")).toBeTruthy();
  });

  it("opens the pool from the cooling down state", async () => {
    const onOpenPortal = vi.fn();
    const { user } = renderWith(<ActivePack onOpenPortal={onOpenPortal} />, {
      answers: {
        "public.structurePacks.current": null,
        "public.structurePacks.rotationInfo": RUNNING,
      },
    });

    expect(await screen.findByText("Portal is cooling down")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "View pool" }));

    expect(onOpenPortal).toHaveBeenCalledOnce();
  });

  it("keeps the pool button off when there is no portal to open", async () => {
    renderWith(<ActivePack />, {
      answers: {
        "public.structurePacks.current": null,
        "public.structurePacks.rotationInfo": RUNNING,
      },
    });

    expect(
      await screen.findByRole("button", { name: "View pool" }),
    ).toHaveProperty("disabled", true);
  });
});
