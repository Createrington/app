import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatInputCommandInteraction } from "discord.js";

const { findPlayer, hasSufficient, getAmount, transfer } = vi.hoisted(() => ({
  findPlayer: vi.fn(),
  hasSufficient: vi.fn(),
  getAmount: vi.fn(),
  transfer: vi.fn(),
}));

vi.mock("@/db", () => ({
  Q: { player: { find: findPlayer } },
  balanceRepo: { hasSufficient, getAmount, transfer },
}));
vi.mock("@/discord/embeds", () => {
  const preset = (kind: string) => (title: string, description?: string) => {
    const embed = {
      field: () => embed,
      build: () => ({ kind, title, description }),
    };
    return embed;
  };
  return {
    EmbedPresets: { error: preset("error"), success: preset("success") },
  };
});
vi.mock("@/discord/utils/cooldown", () => ({ CooldownType: { USER: "user" } }));

import handler from "@/discord/bots/main/interactions/slash-commands/user/pay";

const { execute } = handler;

const SENDER = {
  id: "100000000000000001",
  tag: "sender_handle",
  displayName: "Sender",
  bot: false,
};
const RECIPIENT = {
  id: "100000000000000002",
  tag: "recipient_handle",
  displayName: "Recipient",
  bot: false,
};
const SENDER_PLAYER = { minecraftUuid: "uuid-1", minecraftUsername: "Steve" };
const RECIPIENT_PLAYER = {
  minecraftUuid: "uuid-2",
  minecraftUsername: "Alex_Builds_",
};

function payInteraction(recipient: typeof RECIPIENT = RECIPIENT) {
  const fake = {
    user: SENDER,
    options: {
      getUser: () => recipient,
      getInteger: () => 10,
      getString: () => null,
    },
    deferred: false,
    replied: false,
    reply: vi.fn(async () => {}),
  };
  return { fake, interaction: fake as unknown as ChatInputCommandInteraction };
}

function repliedWith(
  fake: { reply: ReturnType<typeof vi.fn> },
  embed: { kind: string; title: string; description?: string },
) {
  expect(fake.reply).toHaveBeenCalledWith(
    expect.objectContaining({ embeds: [expect.objectContaining(embed)] }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  findPlayer.mockImplementation(async ({ discordId }: { discordId: string }) =>
    discordId === SENDER.id ? SENDER_PLAYER : RECIPIENT_PLAYER,
  );
  hasSufficient.mockResolvedValue(true);
  transfer.mockResolvedValue({ senderBalance: 90 });
});

describe("/pay", () => {
  it("refuses a transfer to yourself", async () => {
    const { fake, interaction } = payInteraction(SENDER);

    await execute(interaction);

    repliedWith(fake, { kind: "error", title: "Invalid Transfer" });
    expect(transfer).not.toHaveBeenCalled();
  });

  it("refuses a transfer to a bot", async () => {
    const { fake, interaction } = payInteraction({ ...RECIPIENT, bot: true });

    await execute(interaction);

    repliedWith(fake, { kind: "error", title: "Invalid Transfer" });
    expect(transfer).not.toHaveBeenCalled();
  });

  it("tells an unregistered sender how to register", async () => {
    findPlayer.mockResolvedValue(null);
    const { fake, interaction } = payInteraction();

    await execute(interaction);

    repliedWith(fake, { kind: "error", title: "Not Registered" });
    expect(transfer).not.toHaveBeenCalled();
  });

  it("says the recipient is not registered", async () => {
    findPlayer.mockImplementation(
      async ({ discordId }: { discordId: string }) =>
        discordId === SENDER.id ? SENDER_PLAYER : null,
    );
    const { fake, interaction } = payInteraction();

    await execute(interaction);

    repliedWith(fake, {
      kind: "error",
      title: "Not Registered",
      description: "Recipient is not registered.",
    });
    expect(transfer).not.toHaveBeenCalled();
  });

  it("shows both amounts when the sender cannot afford the transfer", async () => {
    hasSufficient.mockResolvedValue(false);
    getAmount.mockResolvedValue(4);
    const { fake, interaction } = payInteraction();

    await execute(interaction);

    repliedWith(fake, { kind: "error", title: "Insufficient Balance" });
    expect(transfer).not.toHaveBeenCalled();
  });

  it("confirms the transfer with the recipient's Minecraft username", async () => {
    const { fake, interaction } = payInteraction();

    await execute(interaction);

    expect(transfer).toHaveBeenCalledWith(
      SENDER_PLAYER,
      RECIPIENT_PLAYER,
      10,
      undefined,
    );
    repliedWith(fake, {
      kind: "success",
      title: "Transfer Complete",
      description: "You sent **$10** to Alex\\_Builds\\_",
    });
  });
});
