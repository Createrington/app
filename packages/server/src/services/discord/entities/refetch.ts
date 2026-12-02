import { type Client, type GuildBasedChannel, ChannelType } from "discord.js";
import config from "@/config";
import { getService, Services } from "@/services";
import {
  cleanChannelName,
  keyEntities,
  toCamelCase,
} from "@/services/discord/entities/keys";

/**
 * Fetches all Discord roles, channels, and categories from the live guild
 * using the already-running main bot, then updates the in-memory config.
 *
 * No server restart required: admin tools that read from config.discord.guild
 * will immediately see the new data.
 */
export async function refetchDiscordEntities(): Promise<{
  roles: number;
  channels: number;
  categories: number;
}> {
  const client = (await getService(Services.DISCORD_MAIN_BOT)) as Client<true>;
  const guild = await client.guilds.fetch(config.discord.guild.id);

  await guild.channels.fetch();
  await guild.roles.fetch();

  const roles = keyEntities(
    "Role",
    guild.roles.cache
      .filter((role) => !role.managed && role.name !== "@everyone")
      .sort((a, b) => b.position - a.position)
      .values(),
  );

  const categories = keyEntities(
    "Category",
    guild.channels.cache
      .filter((ch) => ch.type === ChannelType.GuildCategory)
      .values(),
  );

  const channels: Record<string, Record<string, string>> = {};
  const guildChannels = guild.channels.cache.filter(
    (ch): ch is GuildBasedChannel =>
      ch.type === ChannelType.GuildText ||
      ch.type === ChannelType.GuildVoice ||
      ch.type === ChannelType.GuildAnnouncement ||
      ch.type === ChannelType.GuildForum,
  );

  const channelsByCategory = new Map<string, GuildBasedChannel[]>();
  for (const channel of guildChannels.values()) {
    const catId = channel.parentId || "uncategorized";
    if (!channelsByCategory.has(catId)) channelsByCategory.set(catId, []);
    channelsByCategory.get(catId)!.push(channel);
  }

  let channelCount = 0;
  for (const [categoryId, catChannels] of channelsByCategory.entries()) {
    const cat = guild.channels.cache.get(categoryId);
    const categoryKey =
      categoryId === "uncategorized"
        ? "uncategorized"
        : cat
          ? toCamelCase(cat.name)
          : "unknown";

    channels[categoryKey] = keyEntities(
      `Channel in ${categoryKey}`,
      catChannels,
      (name) => toCamelCase(cleanChannelName(name, categoryKey)),
    );
    channelCount += catChannels.length;
  }

  Object.assign(config.discord.guild, { roles, channels, categories });

  logger.info(
    `Refetched Discord entities: ${Object.keys(roles).length} roles, ${channelCount} channels, ${Object.keys(categories).length} categories`,
  );

  return {
    roles: Object.keys(roles).length,
    channels: channelCount,
    categories: Object.keys(categories).length,
  };
}
