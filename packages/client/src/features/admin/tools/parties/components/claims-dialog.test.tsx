import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ClaimBlocksResult } from "@/features/admin/tools/parties/claims";
import { ClaimsDialog } from "@/features/admin/tools/parties/components/claims-dialog";
import type { RouterInput } from "@/lib/trpc";
import { fails, type Answer } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Block = ClaimBlocksResult["blocks"][number];

const BRASS_BASE: Block = {
  dimension: "minecraft:overworld",
  ownerUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  chunkCount: 3,
  forceloadCount: 1,
  minX: 0,
  maxX: 1,
  minZ: 0,
  maxZ: 1,
  chunks: [
    { x: 0, z: 0, forceloaded: true },
    { x: 1, z: 0, forceloaded: false },
    { x: 1, z: 1, forceloaded: false },
  ],
  party: {
    id: 1,
    name: "Brass Works",
    tag: "BRW",
    tagCode: null,
    color: 0xffaa00,
    ownerName: "Steve",
  },
};

const BRASS_NETHER: Block = {
  ...BRASS_BASE,
  dimension: "minecraft:the_nether",
  chunkCount: 1,
  forceloadCount: 0,
  minX: 10,
  maxX: 10,
  minZ: 10,
  maxZ: 10,
  chunks: [{ x: 10, z: 10, forceloaded: false }],
};

const LONE: Block = {
  ...BRASS_BASE,
  ownerUuid: "ec561538-f3fd-461d-aff5-086b22154bce",
  chunkCount: 1,
  forceloadCount: 0,
  minX: -5,
  maxX: -5,
  minZ: -5,
  maxZ: -5,
  chunks: [{ x: -5, z: -5, forceloaded: false }],
  party: null,
};

const CLAIMS: ClaimBlocksResult = {
  syncedAt: "2026-11-27T10:00:00.000Z",
  blocks: [BRASS_BASE, BRASS_NETHER, LONE],
};

function renderDialog(
  claimBlocks: Answer,
  initialPartyId: number | null = null,
) {
  return renderWith(
    <ClaimsDialog
      open
      onOpenChange={vi.fn()}
      serverId={1}
      initialPartyId={initialPartyId}
    />,
    { user: ADMIN, answers: { "admin.parties.claimBlocks": claimBlocks } },
  );
}

function blockRows(): HTMLElement[] {
  return screen
    .getAllByRole("button")
    .filter((button) => button.hasAttribute("aria-expanded"));
}

describe("ClaimsDialog", () => {
  it("lists every claimed block with its size", async () => {
    const { backend } = renderDialog(CLAIMS);

    expect(
      await screen.findByText(/^3 blocks · 5 chunks · synced/),
    ).toBeTruthy();
    expect(blockRows()).toHaveLength(3);
    expect(screen.getByText("No party")).toBeTruthy();
    expect(backend.inputsOf("admin.parties.claimBlocks")).toEqual([
      { serverId: 1 },
    ] satisfies RouterInput["admin"]["parties"]["claimBlocks"][]);
  });

  it("says when the server has not synced any claim", async () => {
    renderDialog(null);

    expect(
      await screen.findByText(
        "No claimed chunk has been synced from the server yet.",
      ),
    ).toBeTruthy();
  });

  it("says when the claims cannot be loaded", async () => {
    renderDialog(fails("INTERNAL_SERVER_ERROR", "boom"));

    expect(
      await screen.findByText("Failed to load the claimed chunks: boom"),
    ).toBeTruthy();
  });

  it("starts filtered to the party it was opened for", async () => {
    renderDialog(CLAIMS, 1);

    expect(await screen.findByText(/^2 blocks · 4 chunks/)).toBeTruthy();
  });

  it("narrows the blocks to one dimension", async () => {
    const { user } = renderDialog(CLAIMS);
    await screen.findByText(/^3 blocks/);

    await user.click(screen.getByRole("tab", { name: "Nether" }));

    expect(screen.getByText(/^1 block · 1 chunk/)).toBeTruthy();
  });

  it("finds the block that holds a block position", async () => {
    const { user } = renderDialog(CLAIMS);
    await screen.findByText(/^3 blocks/);

    await user.type(
      screen.getByPlaceholderText(
        "Search party, tag, owner or x z coordinates...",
      ),
      "-70 -75",
    );

    await waitFor(() =>
      expect(
        screen.getByText("Showing the block that contains this position."),
      ).toBeTruthy(),
    );
    expect(blockRows()).toHaveLength(1);
    expect(blockRows()[0].textContent).toContain("No party");
  });

  it("says when no block matches the search", async () => {
    const { user } = renderDialog(CLAIMS);
    await screen.findByText(/^3 blocks/);

    await user.type(
      screen.getByPlaceholderText(
        "Search party, tag, owner or x z coordinates...",
      ),
      "zzz",
    );

    expect(
      await screen.findByText("No block matches the filters."),
    ).toBeTruthy();
  });

  it("opens a block and copies the teleport command of a chunk", async () => {
    const { user } = renderDialog(CLAIMS);
    await screen.findByText(/^3 blocks/);

    await user.click(blockRows()[0]);

    expect(screen.getByText("Chunks x 0 to 1, z 0 to 1")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Open on BlueMap" })
        .getAttribute("href"),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "1, 1" }));

    expect(await screen.findByText("Teleport command copied")).toBeTruthy();
    expect(await navigator.clipboard.readText()).toContain("24 100 24");
  });

  it("closes an open block on a second click", async () => {
    const { user } = renderDialog(CLAIMS);
    await screen.findByText(/^3 blocks/);

    await user.click(blockRows()[0]);
    await user.click(blockRows()[0]);

    expect(screen.queryByText("Chunks x 0 to 1, z 0 to 1")).toBeNull();
    expect(within(screen.getByRole("dialog")).queryByRole("link")).toBeNull();
  });
});
