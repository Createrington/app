import { EventEmitter } from "node:events";
import { describe, it, expect, vi } from "vitest";
import {
  ChannelType,
  type Client,
  MessageFlags,
  MessageFlagsBitField,
} from "discord.js";
import {
  MessageSource,
  type CachedMessage,
} from "@createrington/shared/socket";

vi.mock("@/config", () => ({
  default: {
    redis: { url: null },
    meta: { links: { website: "https://createrington.com" } },
    discord: { guild: { id: "guild", roles: {}, channels: {} } },
  },
}));
vi.mock("@/db", () => ({ Q: { player: { findAll: vi.fn(async () => []) } } }));

import { Q } from "@/db";
import { MessageCacheService } from "@/services/discord/message/cache/message-cache.service";

const SERVER_ID = 1;
const CHANNEL_ID = "chat";

interface FakeMember {
  displayName: string;
}

interface FakeAuthor {
  id: string;
  username: string;
  displayName: string;
  bot?: boolean;
}

function fakeGuild(members: Record<string, FakeMember> = {}) {
  const cache = new Map(Object.entries(members));
  return {
    members: {
      cache,
      fetch: vi.fn(async (_options: { user: string[] }) => {}),
    },
  };
}

type FakeGuild = ReturnType<typeof fakeGuild>;

function fakeMessage(
  guild: FakeGuild,
  id: string,
  author: FakeAuthor,
  extra: { webhookId?: string; content?: string; flags?: MessageFlags } = {},
) {
  return {
    id,
    channelId: CHANNEL_ID,
    webhookId: extra.webhookId ?? null,
    flags: new MessageFlagsBitField(extra.flags),
    author: {
      bot: false,
      tag: author.username,
      displayAvatarURL: () => `https://cdn/${author.id}.png`,
      ...author,
    },
    get member() {
      return guild.members.cache.get(author.id) ?? null;
    },
    content: extra.content ?? "hello",
    createdAt: new Date(0),
    editedAt: null,
    attachments: new Map(),
    embeds: [],
    reference: null,
  };
}

function fakeBot(guild: FakeGuild, history: ReturnType<typeof fakeMessage>[]) {
  const bot = new EventEmitter() as EventEmitter & Record<string, unknown>;
  bot.user = { id: "bot" };
  bot.channels = {
    fetch: vi.fn(async () => ({
      id: CHANNEL_ID,
      type: ChannelType.GuildText,
      guild,
      messages: {
        fetch: vi.fn(async () => new Map(history.map((m) => [m.id, m]))),
      },
    })),
  };
  return bot;
}

async function startService(
  guild: FakeGuild,
  history: ReturnType<typeof fakeMessage>[] = [],
) {
  const bot = fakeBot(guild, history);
  const service = new MessageCacheService(bot as unknown as Client, {
    servers: [{ serverId: SERVER_ID, channelId: CHANNEL_ID }],
    loadHistoryOnStartup: history.length > 0,
  });
  await service.initialize();
  return { bot, service };
}

function namesById(service: MessageCacheService) {
  return Object.fromEntries(
    service
      .getMessages(SERVER_ID)
      .map((m: CachedMessage) => [m.messageId, m.authorDisplayname]),
  );
}

describe("MessageCacheService author display name", () => {
  it("uses the server nickname of a live message's author", async () => {
    const guild = fakeGuild({ u1: { displayName: "Server Nick" } });
    const { bot, service } = await startService(guild);

    bot.emit(
      "messageCreate",
      fakeMessage(guild, "m1", {
        id: "u1",
        username: "account",
        displayName: "Global Name",
      }),
    );

    expect(namesById(service)).toEqual({ m1: "Server Nick" });
  });

  it("falls back to the account display name when the author is not a member", async () => {
    const guild = fakeGuild();
    const { bot, service } = await startService(guild);

    bot.emit(
      "messageCreate",
      fakeMessage(guild, "m1", {
        id: "u1",
        username: "account",
        displayName: "Global Name",
      }),
    );

    expect(namesById(service)).toEqual({ m1: "Global Name" });
  });

  it("loads the uncached human authors of history before naming them", async () => {
    const guild = fakeGuild({ cached: { displayName: "Cached Nick" } });
    guild.members.fetch.mockImplementation(async () => {
      guild.members.cache.set("fresh", { displayName: "Fresh Nick" });
    });

    const { service } = await startService(guild, [
      fakeMessage(guild, "m1", {
        id: "cached",
        username: "a",
        displayName: "A",
      }),
      fakeMessage(guild, "m2", {
        id: "fresh",
        username: "b",
        displayName: "B",
      }),
      fakeMessage(guild, "m3", {
        id: "fresh",
        username: "b",
        displayName: "B",
      }),
      fakeMessage(guild, "m4", {
        id: "relay",
        username: "Relay",
        displayName: "Relay",
        bot: true,
      }),
      fakeMessage(
        guild,
        "m5",
        { id: "hook", username: "Steve", displayName: "Steve" },
        { webhookId: "hook" },
      ),
    ]);

    expect(guild.members.fetch).toHaveBeenCalledTimes(1);
    expect(guild.members.fetch).toHaveBeenCalledWith({ user: ["fresh"] });
    expect(namesById(service)).toEqual({
      m1: "Cached Nick",
      m2: "Fresh Nick",
      m3: "Fresh Nick",
      m4: "Relay",
      m5: "Steve",
    });
  });

  it("keeps the history with account names when the member lookup fails", async () => {
    const guild = fakeGuild();
    guild.members.fetch.mockRejectedValue(new Error("GuildMembersTimeout"));

    const { service } = await startService(guild, [
      fakeMessage(guild, "m1", {
        id: "u1",
        username: "account",
        displayName: "Global Name",
      }),
    ]);

    expect(namesById(service)).toEqual({ m1: "Global Name" });
  });
});

describe("MessageCacheService web messages", () => {
  const BOT = {
    id: "bot",
    username: "Createrington",
    displayName: "Createrington",
    bot: true,
  };

  it("names a message sent from the website after the player who sent it", async () => {
    vi.mocked(Q.player.findAll).mockResolvedValueOnce([
      {
        discordId: "d1",
        minecraftUsername: "Alex",
        minecraftUuid: "uuid-alex",
      },
    ] as never);
    const guild = fakeGuild();
    const { bot, service } = await startService(guild);

    bot.emit(
      "messageCreate",
      fakeMessage(guild, "m1", BOT, { content: "**<alex>**: hi there" }),
    );

    const [cached] = service.getMessages(SERVER_ID);
    expect(cached.source).toBe(MessageSource.WEB);
    expect(cached.content).toBe("hi there");
    expect(cached.webData).toEqual({
      originalAuthor: {
        id: "d1",
        username: "Alex",
        displayName: "Alex",
        avatarUrl: "https://createrington.com/api/skin/uuid-alex/avatar",
      },
    });
  });

  it("keeps the name of a web sender it does not know, without an avatar", async () => {
    const guild = fakeGuild();
    const { bot, service } = await startService(guild);

    bot.emit(
      "messageCreate",
      fakeMessage(guild, "m1", BOT, { content: "**<Web User>**:" }),
    );

    const [cached] = service.getMessages(SERVER_ID);
    expect(cached.content).toBe("");
    expect(cached.webData?.originalAuthor).toEqual({
      id: "",
      username: "Web User",
      displayName: "Web User",
      avatarUrl: "",
    });
  });

  it("leaves a bot message without the web prefix as it is", async () => {
    const guild = fakeGuild();
    const { bot, service } = await startService(guild);

    bot.emit(
      "messageCreate",
      fakeMessage(guild, "m1", BOT, { content: "Restarting soon" }),
    );

    const [cached] = service.getMessages(SERVER_ID);
    expect(cached.content).toBe("Restarting soon");
    expect(cached.webData).toBeUndefined();
  });
});

describe("MessageCacheService ephemeral replies", () => {
  const BOT = {
    id: "bot",
    username: "Createrington",
    displayName: "Createrington",
    bot: true,
  };

  it("keeps a private reply to a command out of the cache and the broadcast", async () => {
    const guild = fakeGuild();
    const { bot, service } = await startService(guild);
    const created = vi.fn();
    service.on("messageCreate", created);

    bot.emit(
      "messageCreate",
      fakeMessage(guild, "m1", BOT, {
        content: "",
        flags: MessageFlags.Ephemeral,
      }),
    );

    expect(service.getMessages(SERVER_ID)).toEqual([]);
    expect(created).not.toHaveBeenCalled();
  });

  it("ignores the later edit of a private reply", async () => {
    const guild = fakeGuild();
    const { bot, service } = await startService(guild);
    const updated = vi.fn();
    service.on("messageUpdate", updated);
    const reply = (content: string) =>
      fakeMessage(guild, "m1", BOT, { content, flags: MessageFlags.Ephemeral });

    bot.emit("messageCreate", reply(""));
    bot.emit("messageUpdate", reply(""), reply("Your vote link is ready"));

    expect(service.getMessages(SERVER_ID)).toEqual([]);
    expect(updated).not.toHaveBeenCalled();
  });

  it("still caches a public bot message in the same channel", async () => {
    const guild = fakeGuild();
    const { bot, service } = await startService(guild);

    bot.emit(
      "messageCreate",
      fakeMessage(guild, "m1", BOT, { content: "Restarting soon" }),
    );

    expect(service.getMessages(SERVER_ID)).toHaveLength(1);
  });
});
