import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { PromoteDialog } from "@/features/admin/owner/components/promote-dialog";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Search = RouterOutput["owner"]["admins"]["searchPlayers"];

const STEVE = {
  discordId: "100000000000000001",
  minecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  minecraftUsername: "Steve",
};

const CANDIDATES: Search = { players: [STEVE] };

function renderDialog(answers: Record<string, unknown>) {
  const onSuccess = vi.fn();
  const rendered = renderWith(
    <PromoteDialog open onClose={vi.fn()} onSuccess={onSuccess} />,
    { answers, user: ADMIN },
  );
  return { ...rendered, onSuccess };
}

function search() {
  return screen.getByPlaceholderText(
    "Search by Minecraft username or Discord ID",
  );
}

function promoteButton() {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Promote" });
}

describe("PromoteDialog", () => {
  it("needs a picked player before it can promote", () => {
    renderDialog({});

    expect(promoteButton().disabled).toBe(true);
  });

  it("says when the search finds no player who is not already an admin", async () => {
    const { user } = renderDialog({
      "owner.admins.searchPlayers": { players: [] },
    });

    await user.type(search(), "nobody");

    expect(
      await screen.findByText("No matching non-admin players."),
    ).toBeTruthy();
  });

  it("lets the owner change the picked player", async () => {
    const { user } = renderDialog({
      "owner.admins.searchPlayers": CANDIDATES,
    });

    await user.type(search(), "ste");
    await user.click(await screen.findByRole("button", { name: /Steve/ }));
    expect(promoteButton().disabled).toBe(false);
    await user.click(screen.getByRole("button", { name: "Change" }));

    expect(promoteButton().disabled).toBe(true);
    expect(search()).toBeTruthy();
  });

  it("sends the trimmed reason with the promotion", async () => {
    const { user, backend, onSuccess } = renderDialog({
      "owner.admins.searchPlayers": CANDIDATES,
      "owner.admins.promote": {
        discordRoleAdded: true,
        minecraftUsername: null,
      },
    });

    await user.type(search(), "ste");
    await user.click(await screen.findByRole("button", { name: /Steve/ }));
    await user.type(
      screen.getByLabelText("Reason (optional)"),
      "  handles tickets ",
    );
    await user.click(promoteButton());

    await vi.waitFor(() =>
      expect(onSuccess).toHaveBeenCalledWith({
        discordRoleAdded: true,
        minecraftUsername: "Steve",
      }),
    );
    expect(backend.inputsOf("owner.admins.promote")).toEqual([
      { discordId: STEVE.discordId, reason: "handles tickets" },
    ]);
  });

  it("shows the error when the promotion fails", async () => {
    const { user, onSuccess } = renderDialog({
      "owner.admins.searchPlayers": CANDIDATES,
      "owner.admins.promote": fails("CONFLICT", "Already an admin"),
    });

    await user.type(search(), "ste");
    await user.click(await screen.findByRole("button", { name: /Steve/ }));
    await user.click(promoteButton());

    expect(await screen.findByText("Already an admin")).toBeTruthy();
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
