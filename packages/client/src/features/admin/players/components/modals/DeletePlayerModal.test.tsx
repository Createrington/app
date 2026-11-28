import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { DeletePlayerModal } from "@/features/admin/players/components/modals/DeletePlayerModal";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Player = RouterOutput["admin"]["players"]["players"]["get"]["player"];

const PLAYER: Player = {
  id: 1,
  minecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  minecraftUsername: "Steve",
  discordId: "100000000000000001",
  online: false,
  lastSeen: "2026-11-27T10:00:00.000Z",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-11-27T10:00:00.000Z",
  currentServerId: null,
  logoutX: null,
  logoutY: null,
  logoutZ: null,
  logoutDimension: null,
};

function renderModal(answer: unknown) {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  const rendered = renderWith(
    <DeletePlayerModal
      open
      onClose={onClose}
      player={PLAYER}
      onSuccess={onSuccess}
    />,
    { answers: { "admin.players.players.delete": answer }, user: ADMIN },
  );
  return { ...rendered, onClose, onSuccess };
}

describe("DeletePlayerModal", () => {
  it("deletes the player after a reason and the typed DELETE", async () => {
    const { user, backend, onClose, onSuccess } = renderModal(undefined);
    const deleteButton = screen.getByRole<HTMLButtonElement>("button", {
      name: "Delete Player",
    });

    expect(deleteButton.disabled).toBe(true);
    await user.type(
      screen.getByLabelText("Reason for Deletion"),
      " requested erasure ",
    );
    await user.click(deleteButton);
    await user.type(screen.getByLabelText(/to confirm/), "DELETE");
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(await screen.findByText("Player deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.players.players.delete")).toEqual([
      { id: PLAYER.minecraftUuid, reason: "requested erasure" },
    ]);
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("reports a failed delete and keeps the player", async () => {
    const { user, onClose, onSuccess } = renderModal(
      fails("INTERNAL_SERVER_ERROR"),
    );

    await user.type(screen.getByLabelText("Reason for Deletion"), "erasure");
    await user.click(screen.getByRole("button", { name: "Delete Player" }));
    await user.type(screen.getByLabelText(/to confirm/), "DELETE");
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(await screen.findByText("Failed to delete player")).toBeTruthy();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toBeTruthy();
  });
});
