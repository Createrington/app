import type { CachedMessage } from "@createrington/shared/socket";
import { MessageSource } from "@createrington/shared/socket";
import { bluemapUrl } from "@/lib/minecraft";
import {
  DISCORD_TIMESTAMP_PATTERN_SOURCE,
  formatDiscordTimestamp,
} from "@/lib/discord-timestamp";
import type { MessageGroup } from "./types";

const XAERO_WAYPOINT_REGEX =
  /xaero-waypoint:([^:]+):[^:]*:(-?\d+|~):(-?\d+|~):(-?\d+|~):[^:]*:[^:]*:[^:]*:(Internal-[\w-]+)/g;

export function transformWaypoints(text: string): string {
  return text.replace(
    XAERO_WAYPOINT_REGEX,
    (_, name, x, y, z, dimensionId: string) => {
      const safeX = x === "~" ? 0 : Number(x);
      const safeY = y === "~" ? 64 : Number(y);
      const safeZ = z === "~" ? 0 : Number(z);

      const url = bluemapUrl(dimensionId, safeX, safeY, safeZ);

      return `[${name} (${safeX}, ${safeY}, ${safeZ})](${url})`;
    },
  );
}

export function processDiscordTimestamps(text: string): string {
  return text.replace(
    new RegExp(DISCORD_TIMESTAMP_PATTERN_SOURCE, "g"),
    (match, ts: string, style?: string) => {
      const date = new Date(Number(ts) * 1000);
      if (Number.isNaN(date.getTime())) return match;
      return formatDiscordTimestamp(date, style);
    },
  );
}

export function resolveAuthor(message: CachedMessage) {
  const source = message.source ?? MessageSource.DISCORD;
  let displayName = message.authorDisplayname || message.authorUsername;
  let avatarUrl = message.authorAvatarUrl;

  if (source === MessageSource.MINECRAFT && message.minecraftData) {
    displayName = message.minecraftData.playerName;
  } else if (source === MessageSource.WEB && message.webData) {
    displayName = message.webData.originalAuthor.displayName;
    avatarUrl = message.webData.originalAuthor.avatarUrl;
  }
  return { displayName, avatarUrl, source };
}

export function groupMessages(messages: CachedMessage[]): MessageGroup[] {
  const groups: MessageGroup[] = [];

  for (const msg of messages) {
    const { displayName, avatarUrl, source } = resolveAuthor(msg);
    const author = msg.webData?.originalAuthor.username ?? msg.authorUsername;
    const groupKey = `${author}::${source}`;

    const lastGroup = groups[groups.length - 1];
    if (lastGroup && lastGroup.key === groupKey) {
      lastGroup.messages.push(msg);
    } else {
      groups.push({
        key: groupKey,
        displayName,
        avatarUrl,
        source,
        messages: [msg],
      });
    }
  }

  return groups;
}

export function groupHasHighlight(
  group: MessageGroup,
  highlighted: Set<string>,
): boolean {
  return group.messages.some((m) => highlighted.has(m.messageId));
}
