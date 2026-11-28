import { screen } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { EditPlayerModal } from "@/features/admin/players/components/modals/EditPlayerModal";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Player = RouterOutput["admin"]["players"]["players"]["get"]["player"];
type Updated = RouterOutput["admin"]["players"]["players"]["update"];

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

const MOVED = "1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9";

function Where() {
  return <p>at {useLocation().pathname}</p>;
}

function renderModal(answers: Record<string, unknown> = {}) {
  const onClose = vi.fn();
  const rendered = renderWith(
    <>
      <EditPlayerModal open onClose={onClose} player={PLAYER} />
      <Where />
    </>,
    { answers, user: ADMIN, path: `/admin/players/${PLAYER.minecraftUuid}` },
  );
  return { ...rendered, onClose };
}

function field(label: string) {
  return screen.getByLabelText(label);
}

function review() {
  return screen.getByRole("button", { name: "Review Changes" });
}

describe("EditPlayerModal", () => {
  it("says there is nothing to save without a change", async () => {
    const { user } = renderModal();

    await user.click(review());

    expect(screen.getByText("No changes to save")).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("checks the username, the Discord id and the reason", async () => {
    const { user } = renderModal();

    await user.clear(field("Minecraft Username"));
    await user.type(field("Minecraft Username"), "bad name!");
    await user.clear(field("Discord ID"));
    await user.type(field("Discord ID"), "123");
    await user.type(field("Reason for Update"), "abc");
    await user.click(review());

    expect(
      screen.getByText(
        "Username can only contain letters, numbers, and underscores",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Discord ID must be 17-20 digits")).toBeTruthy();
    expect(
      screen.getByText("Reason must be at least 5 characters"),
    ).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("rejects a username longer than sixteen characters", async () => {
    const { user } = renderModal();

    await user.clear(field("Minecraft Username"));
    await user.type(field("Minecraft Username"), "a".repeat(17));
    await user.type(field("Reason for Update"), "rename request");
    await user.click(review());

    expect(
      screen.getByText("Username must not exceed 16 characters"),
    ).toBeTruthy();
  });

  it("sends only the changed field after the admin confirms, then follows the new uuid", async () => {
    const updated: Updated = {
      player: { ...PLAYER, minecraftUuid: MOVED, minecraftUsername: "Steve2" },
    };
    const { user, backend, onClose } = renderModal({
      "admin.players.players.update": updated,
    });

    await user.clear(field("Minecraft Username"));
    await user.type(field("Minecraft Username"), "Steve2");
    await user.type(field("Reason for Update"), "  account change  ");
    expect(screen.getByText("• Username: Steve → Steve2")).toBeTruthy();
    await user.click(review());

    const confirm = screen.getByRole("alertdialog", {
      name: "Confirm Player Update",
    });
    expect(confirm.textContent).toContain("Username: Steve → Steve2");
    await user.click(screen.getByRole("button", { name: "Confirm & Update" }));

    expect(await screen.findByText("Player updated")).toBeTruthy();
    expect(backend.inputsOf("admin.players.players.update")).toEqual([
      {
        id: PLAYER.minecraftUuid,
        minecraftUsername: "Steve2",
        reason: "account change",
      },
    ]);
    expect(onClose).toHaveBeenCalled();
    expect(await screen.findByText(`at /admin/players/${MOVED}`)).toBeTruthy();
  });

  it("shows the server error and stays on the player when the update fails", async () => {
    const { user, onClose } = renderModal({
      "admin.players.players.update": fails(
        "CONFLICT",
        "Discord ID already linked",
      ),
    });

    await user.clear(field("Discord ID"));
    await user.type(field("Discord ID"), "100000000000000009");
    await user.type(field("Reason for Update"), "relinked account");
    await user.click(review());
    await user.click(screen.getByRole("button", { name: "Confirm & Update" }));

    expect(await screen.findByText("Discord ID already linked")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByText(`at /admin/players/${PLAYER.minecraftUuid}`),
    ).toBeTruthy();
  });
});
