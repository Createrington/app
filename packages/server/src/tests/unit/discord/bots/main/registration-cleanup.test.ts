import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  ChannelType,
  DiscordAPIError,
  OverwriteType,
  RESTJSONErrorCodes,
  type Client,
  type Guild,
} from "discord.js";

const { lookupMember, findPlayer } = vi.hoisted(() => ({
  lookupMember: vi.fn(),
  findPlayer: vi.fn(),
}));

vi.mock("@/discord/utils/lookup", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/discord/utils/lookup")>()),
  lookupMember,
}));

vi.mock("@/db", () => ({ Q: { player: { find: findPlayer } } }));

vi.mock("@/config", () => ({
  default: { discord: { guild: { id: "guild" } } },
}));

vi.mock("@/discord/constants", () => ({
  Discord: {
    Categories: { VERIFICATION: "verification" },
    Roles: { VERIFIED: "verified" },
  },
}));

vi.mock("@/discord/components/presets/registration", () => ({
  RegistrationComponentPresets: {
    closing: () => ({ components: [], flags: 0 }),
  },
}));

import {
  AUTO_CLOSE_MS,
  CLOSE_GRACE_MS,
  deleteVerificationChannelsOf,
  sweepRegistrationChannels,
} from "@/discord/bots/main/registration-cleanup";

function verificationChannel(memberId: string) {
  return {
    id: `verify-${memberId}`,
    parentId: "verification",
    type: ChannelType.GuildText,
    permissionOverwrites: {
      cache: [{ id: memberId, type: OverwriteType.Member }],
    },
    send: vi.fn(async () => undefined),
    delete: vi.fn(async () => undefined),
  };
}

function botWith(channels: ReturnType<typeof verificationChannel>[]): Client {
  const cache = new Map(channels.map((channel) => [channel.id, channel]));
  const collection = Object.assign(cache, {
    filter: (keep: (channel: (typeof channels)[number]) => boolean) =>
      new Map([...cache].filter(([, channel]) => keep(channel))),
  });
  return {
    guilds: {
      cache: new Map([["guild", { channels: { cache: collection } }]]),
    },
  } as unknown as Client;
}

function member(verified: boolean) {
  return {
    user: { tag: "someone" },
    roles: { cache: { has: () => verified } },
  };
}

const HOUR_MS = 60 * 60 * 1000;

function unknownChannelError() {
  return new DiscordAPIError(
    { code: RESTJSONErrorCodes.UnknownChannel, message: "Unknown Channel" },
    RESTJSONErrorCodes.UnknownChannel,
    404,
    "DELETE",
    "/channels/1",
    {},
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  lookupMember.mockReset();
  findPlayer.mockReset();
  findPlayer.mockResolvedValue(null);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("sweepRegistrationChannels", () => {
  it("deletes the channel of a member Discord reports gone", async () => {
    const channel = verificationChannel("1");
    lookupMember.mockResolvedValue({ state: "gone" });

    await sweepRegistrationChannels(botWith([channel]));
    await vi.advanceTimersByTimeAsync(CLOSE_GRACE_MS);

    expect(channel.delete).toHaveBeenCalledTimes(1);
  });

  it("keeps the channel when the member lookup fails", async () => {
    const channel = verificationChannel("1");
    lookupMember.mockResolvedValue({ state: "unavailable" });

    await sweepRegistrationChannels(botWith([channel]));
    await vi.advanceTimersByTimeAsync(CLOSE_GRACE_MS);

    expect(channel.send).not.toHaveBeenCalled();
    expect(channel.delete).not.toHaveBeenCalled();
  });

  it("keeps the channel of a member who has not registered yet and closes a verified one", async () => {
    const waiting = verificationChannel("1");
    const done = verificationChannel("2");
    lookupMember.mockImplementation(async (id: string) => ({
      state: "found",
      member: member(id === "2"),
    }));

    await sweepRegistrationChannels(botWith([waiting, done]));
    await vi.advanceTimersByTimeAsync(CLOSE_GRACE_MS);

    expect(waiting.delete).not.toHaveBeenCalled();
    expect(done.delete).toHaveBeenCalledTimes(1);
  });

  it("keeps a verified member's channel open until 24 hours after they registered", async () => {
    const channel = verificationChannel("1");
    lookupMember.mockResolvedValue({ state: "found", member: member(true) });
    findPlayer.mockResolvedValue({
      createdAt: new Date(Date.now() - 2 * HOUR_MS),
    });

    await sweepRegistrationChannels(botWith([channel]));
    await vi.advanceTimersByTimeAsync(21 * HOUR_MS);

    expect(findPlayer).toHaveBeenCalledWith({ discordId: "1" });
    expect(channel.send).not.toHaveBeenCalled();
    expect(channel.delete).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(HOUR_MS + CLOSE_GRACE_MS);

    expect(channel.delete).toHaveBeenCalledTimes(1);
  });

  it("closes the channel of a member who registered more than 24 hours ago", async () => {
    const channel = verificationChannel("1");
    lookupMember.mockResolvedValue({ state: "found", member: member(true) });
    findPlayer.mockResolvedValue({
      createdAt: new Date(Date.now() - AUTO_CLOSE_MS - HOUR_MS),
    });

    await sweepRegistrationChannels(botWith([channel]));
    await vi.advanceTimersByTimeAsync(CLOSE_GRACE_MS);

    expect(channel.delete).toHaveBeenCalledTimes(1);
  });

  it("logs nothing when the member already closed the channel", async () => {
    const channel = verificationChannel("1");
    channel.send.mockRejectedValue(unknownChannelError());
    channel.delete.mockRejectedValue(unknownChannelError());
    lookupMember.mockResolvedValue({ state: "gone" });
    const logged = vi.spyOn(logger, "error").mockImplementation(() => logger);

    await sweepRegistrationChannels(botWith([channel]));
    await vi.advanceTimersByTimeAsync(CLOSE_GRACE_MS);

    expect(channel.delete).toHaveBeenCalledTimes(1);
    expect(logged).not.toHaveBeenCalled();
    logged.mockRestore();
  });
});

describe("deleteVerificationChannelsOf", () => {
  it("deletes only the leaving member's verification channel", async () => {
    const leaving = verificationChannel("1");
    const staying = verificationChannel("2");
    const guild = botWith([leaving, staying]).guilds.cache.get(
      "guild",
    ) as Guild;

    await deleteVerificationChannelsOf(guild, "1");

    expect(leaving.delete).toHaveBeenCalledTimes(1);
    expect(staying.delete).not.toHaveBeenCalled();
  });

  it("leaves channels outside the verification category alone", async () => {
    const ticket = { ...verificationChannel("1"), parentId: "tickets" };
    const guild = botWith([ticket]).guilds.cache.get("guild") as Guild;

    await deleteVerificationChannelsOf(guild, "1");

    expect(ticket.delete).not.toHaveBeenCalled();
  });
});
