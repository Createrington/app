import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { RotationHistory } from "@/features/admin/structure-packs/components/rotation-history";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type History = RouterOutput["admin"]["structurePacks"]["rotation"]["history"];
type Packs = RouterOutput["admin"]["structurePacks"]["list"];

const PACKS: Packs = [
  {
    id: 1,
    name: "Medieval",
    description: null,
    enabled: true,
    isActive: false,
    lastActivatedAt: null,
    installedFiles: null,
    deletedAt: null,
    createdAt: "2026-10-01T10:00:00.000Z",
    updatedAt: "2026-10-01T10:00:00.000Z",
    mods: [],
  },
  {
    id: 2,
    name: "Desert",
    description: null,
    enabled: true,
    isActive: true,
    lastActivatedAt: "2026-11-20T10:00:00.000Z",
    installedFiles: null,
    deletedAt: null,
    createdAt: "2026-10-01T10:00:00.000Z",
    updatedAt: "2026-10-01T10:00:00.000Z",
    mods: [],
  },
];

function history(items: History["items"]): History {
  return {
    items,
    pagination: { page: 0, limit: 10, total: items.length, totalPages: 1 },
  };
}

describe("RotationHistory", () => {
  it("names the packs each rotation moved between", async () => {
    const { backend } = renderWith(<RotationHistory />, {
      user: ADMIN,
      answers: {
        "admin.structurePacks.list": PACKS,
        "admin.structurePacks.rotation.history": history([
          {
            id: 20,
            outgoingPackId: 1,
            incomingPackId: 2,
            rotatedAt: "2026-11-20T10:00:00.000Z",
            success: true,
            failureReason: null,
            weightsSnapshot: null,
          },
          {
            id: 19,
            outgoingPackId: null,
            incomingPackId: 9,
            rotatedAt: "2026-11-13T10:00:00.000Z",
            success: false,
            failureReason: "Server offline",
            weightsSnapshot: null,
          },
        ]),
      },
    });

    await screen.findByText("Medieval");
    const [, ok, failed] = screen.getAllByRole("row");
    expect(within(ok).getByText("Medieval")).toBeTruthy();
    expect(within(ok).getByText("Desert")).toBeTruthy();
    expect(within(ok).getByText("OK")).toBeTruthy();
    expect(within(failed).getByText("Pack #9")).toBeTruthy();
    expect(within(failed).getByText("Failed")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.rotation.history")).toEqual([
      { page: 0, limit: 10 },
    ]);
  });

  it("says when no rotation has happened", async () => {
    renderWith(<RotationHistory />, {
      user: ADMIN,
      answers: {
        "admin.structurePacks.list": PACKS,
        "admin.structurePacks.rotation.history": history([]),
      },
    });

    expect(await screen.findByText("No rotations yet")).toBeTruthy();
  });

  it("shows why the history could not be loaded", async () => {
    renderWith(<RotationHistory />, {
      user: ADMIN,
      answers: {
        "admin.structurePacks.list": PACKS,
        "admin.structurePacks.rotation.history": fails(
          "BAD_REQUEST",
          "History is unavailable",
        ),
      },
    });

    expect(await screen.findByText("History is unavailable")).toBeTruthy();
  });
});
