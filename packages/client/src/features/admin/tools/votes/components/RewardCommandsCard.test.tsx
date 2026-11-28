import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuthRole } from "@createrington/shared/auth";
import { RewardCommandsCard } from "@/features/admin/tools/votes/components/RewardCommandsCard";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Commands = RouterOutput["admin"]["votes"]["rewardCommands"];
type Account = RouterOutput["user"]["account"]["me"];

const COMMANDS: Commands = {
  perVote: ["give {player} diamond 1"],
  afterPayout: ["tell {player} thanks for voting"],
};

function accountOf(isOwner: boolean): Account {
  return {
    discordId: ADMIN.discordId,
    discordUsername: ADMIN.username,
    discordAvatar: null,
    minecraftUuid: ADMIN.minecraftUuid ?? "",
    minecraftUsername: ADMIN.minecraftUsername ?? "",
    role: AuthRole.ADMIN,
    isOwner,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function renderCard(isOwner: boolean, answers: Answers = {}) {
  return renderWith(<RewardCommandsCard />, {
    user: ADMIN,
    answers: {
      "admin.votes.rewardCommands": COMMANDS,
      "user.account.me": accountOf(isOwner),
      ...answers,
    },
  });
}

function saveButton() {
  return screen.getByRole("button", { name: "Save commands" });
}

describe("RewardCommandsCard", () => {
  it("shows the commands read only to an admin who is not the owner", async () => {
    renderCard(false);

    const command = await screen.findByRole("textbox", {
      name: "For each vote command 1",
    });
    expect(command).toHaveProperty("value", "give {player} diamond 1");
    expect(command).toHaveProperty("disabled", true);
    expect(
      await screen.findByText("Only the owner can change these commands."),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add command" })).toBeNull();
  });

  it("says when the commands cannot be loaded", async () => {
    renderCard(true, {
      "admin.votes.rewardCommands": fails("INTERNAL_SERVER_ERROR", "boom"),
    });

    expect(
      await screen.findByText("Failed to load the reward commands: boom"),
    ).toBeTruthy();
  });

  it("saves trimmed commands and keeps the saved list", async () => {
    const saved: Commands = {
      perVote: ["give {player} diamond 1", "give {player} emerald 2"],
      afterPayout: ["tell {player} thanks for voting"],
    };
    const { user, backend } = renderCard(true, {
      "owner.voteRewards.update": saved,
    });
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "Add command" }),
      ).toHaveLength(2),
    );

    await user.click(screen.getAllByRole("button", { name: "Add command" })[0]);
    await user.type(
      screen.getByRole("textbox", { name: "For each vote command 2" }),
      "  give {{player} emerald 2  ",
    );
    await user.click(saveButton());

    await screen.findByText("Reward commands saved");
    const sent: RouterInput["owner"]["voteRewards"]["update"][] = [saved];
    expect(backend.inputsOf("owner.voteRewards.update")).toEqual(sent);
    expect(screen.queryByRole("button", { name: "Save commands" })).toBeNull();
    expect(
      screen.getByRole("textbox", { name: "For each vote command 2" }),
    ).toHaveProperty("value", "give {player} emerald 2");
  });

  it("will not save an empty command", async () => {
    const { user } = renderCard(true);
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "Add command" }),
      ).toHaveLength(2),
    );

    await user.click(screen.getAllByRole("button", { name: "Add command" })[1]);

    expect(saveButton()).toHaveProperty("disabled", true);
  });

  it("will not save {count} in a per vote command", async () => {
    const { user } = renderCard(true);
    const command = await screen.findByRole("textbox", {
      name: "For each vote command 1",
    });
    await waitFor(() => expect(command).toHaveProperty("disabled", false));

    await user.type(command, " {{count}");

    expect(saveButton()).toHaveProperty("disabled", true);
  });

  it("keeps the last per vote command and lets after payout go empty", async () => {
    const { user } = renderCard(true);
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "Remove command" }),
      ).toHaveLength(2),
    );

    const [perVote, afterPayout] = screen.getAllByRole("button", {
      name: "Remove command",
    });
    expect(perVote).toHaveProperty("disabled", true);
    await user.click(afterPayout);

    expect(
      screen.queryByRole("textbox", { name: "After the payout command 1" }),
    ).toBeNull();
    expect(saveButton()).toHaveProperty("disabled", false);
  });

  it("discards the changes back to the stored commands", async () => {
    const { user } = renderCard(true);
    const command = await screen.findByRole("textbox", {
      name: "For each vote command 1",
    });
    await waitFor(() => expect(command).toHaveProperty("disabled", false));

    await user.clear(command);
    await user.type(command, "say hi");
    await user.click(screen.getByRole("button", { name: "Discard changes" }));

    expect(command).toHaveProperty("value", "give {player} diamond 1");
    expect(screen.queryByRole("button", { name: "Save commands" })).toBeNull();
  });

  it("stops adding commands at ten", async () => {
    const { user } = renderCard(true);
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "Add command" }),
      ).toHaveLength(2),
    );

    const add = screen.getAllByRole("button", { name: "Add command" })[0];
    for (let i = 0; i < 9; i += 1) await user.click(add);

    expect(
      screen.getByRole("textbox", { name: "For each vote command 10" }),
    ).toBeTruthy();
    expect(add).toHaveProperty("disabled", true);
  });
});
