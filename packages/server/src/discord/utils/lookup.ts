import config from "@/config";
import { mainBot } from "@/discord/bots/main/client";
import {
  DiscordAPIError,
  RESTJSONErrorCodes,
  type AnyThreadChannel,
  type Guild,
  type GuildMember,
  type GuildTextBasedChannel,
} from "discord.js";

export type Lookup<K extends string, T> =
  | ({ state: "found" } & Record<K, T>)
  | { state: "gone" }
  | { state: "unavailable" };

export type MemberLookup = Lookup<"member", GuildMember>;
export type ChannelLookup = Lookup<"channel", GuildTextBasedChannel>;
export type ThreadLookup = Lookup<"thread", AnyThreadChannel>;

export function isDiscordError(
  error: unknown,
  ...codes: RESTJSONErrorCodes[]
): boolean {
  return (
    error instanceof DiscordAPIError &&
    codes.includes(error.code as RESTJSONErrorCodes)
  );
}

export function getMainGuild(): Guild | null {
  return mainBot.guilds.cache.get(config.discord.guild.id) ?? null;
}

export async function lookupMember(
  discordId: string,
  options: { force?: boolean } = {},
): Promise<MemberLookup> {
  const guild = getMainGuild();
  if (!guild) {
    logger.warn(`Main guild is not cached, cannot look up ${discordId}`);
    return { state: "unavailable" };
  }
  return fetchMember(guild, discordId, options);
}

export async function fetchMember(
  guild: Guild,
  discordId: string,
  options: { force?: boolean } = {},
): Promise<MemberLookup> {
  try {
    const member = await guild.members.fetch({
      user: discordId,
      force: options.force ?? false,
    });
    return { state: "found", member };
  } catch (error) {
    if (
      isDiscordError(
        error,
        RESTJSONErrorCodes.UnknownMember,
        RESTJSONErrorCodes.UnknownUser,
      )
    ) {
      return { state: "gone" };
    }
    logger.warn(`Could not fetch guild member ${discordId}:`, error);
    return { state: "unavailable" };
  }
}

export async function lookupChannel(
  channelId: string | null,
): Promise<ChannelLookup> {
  if (!channelId) return { state: "gone" };
  try {
    const channel = await mainBot.channels.fetch(channelId);
    if (channel && channel.isTextBased() && !channel.isDMBased()) {
      return { state: "found", channel };
    }
    return { state: "gone" };
  } catch (error) {
    if (isDiscordError(error, RESTJSONErrorCodes.UnknownChannel)) {
      return { state: "gone" };
    }
    logger.warn(`Could not fetch channel ${channelId}:`, error);
    return { state: "unavailable" };
  }
}

export async function lookupThread(threadId: string): Promise<ThreadLookup> {
  try {
    const channel = await mainBot.channels.fetch(threadId);
    return channel?.isThread()
      ? { state: "found", thread: channel }
      : { state: "gone" };
  } catch (error) {
    if (isDiscordError(error, RESTJSONErrorCodes.UnknownChannel)) {
      return { state: "gone" };
    }
    logger.warn(`Could not fetch thread ${threadId}:`, error);
    return { state: "unavailable" };
  }
}

export type KickResult = "kicked" | "gone" | "failed";

export async function kickMember(
  discordId: string,
  reason: string,
): Promise<KickResult> {
  const lookup = await lookupMember(discordId);
  if (lookup.state === "gone") return "gone";
  if (lookup.state === "unavailable") {
    logger.error(`Could not look up ${discordId} in Discord to kick them`);
    return "failed";
  }
  try {
    await lookup.member.kick(reason);
    return "kicked";
  } catch (error) {
    logger.error(`Failed to kick ${discordId} from Discord:`, error);
    return "failed";
  }
}
