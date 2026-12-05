import {
  type GuildMember,
  PermissionFlagsBits,
  PermissionsBitField,
  type Role,
} from "discord.js";

const ELEVATED_PERMISSIONS = new PermissionsBitField([
  PermissionFlagsBits.Administrator,
  PermissionFlagsBits.ManageGuild,
  PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.ManageChannels,
  PermissionFlagsBits.ManageMessages,
  PermissionFlagsBits.ManageThreads,
  PermissionFlagsBits.ManageWebhooks,
  PermissionFlagsBits.ManageNicknames,
  PermissionFlagsBits.ManageEvents,
  PermissionFlagsBits.ManageGuildExpressions,
  PermissionFlagsBits.PinMessages,
  PermissionFlagsBits.BypassSlowmode,
  PermissionFlagsBits.KickMembers,
  PermissionFlagsBits.BanMembers,
  PermissionFlagsBits.ModerateMembers,
  PermissionFlagsBits.MuteMembers,
  PermissionFlagsBits.DeafenMembers,
  PermissionFlagsBits.MoveMembers,
  PermissionFlagsBits.MentionEveryone,
  PermissionFlagsBits.ViewAuditLog,
  PermissionFlagsBits.ViewGuildInsights,
  PermissionFlagsBits.ViewCreatorMonetizationAnalytics,
]);

function elevatedIn(granted: Readonly<PermissionsBitField>): string[] {
  return new PermissionsBitField(
    granted.bitfield & ELEVATED_PERMISSIONS.bitfield,
  ).toArray();
}

export function getUnassignableReason(
  role: Role,
  me: GuildMember,
): string | null {
  if (role.id === role.guild.roles.everyone.id) return "is the @everyone role";
  if (role.managed) return "is managed by an integration";

  const elevated = elevatedIn(role.permissions);
  if (elevated.length > 0) {
    return `grants moderation permissions (${elevated.join(", ")})`;
  }

  for (const channel of role.guild.channels.cache.values()) {
    if (channel.isThread()) continue;

    const overwrite = channel.permissionOverwrites.cache.get(role.id);
    if (!overwrite) continue;

    const elevatedInChannel = elevatedIn(overwrite.allow);
    if (elevatedInChannel.length > 0) {
      return `grants moderation permissions in ${channel} (${elevatedInChannel.join(", ")})`;
    }
  }

  if (me.roles.highest.comparePositionTo(role) <= 0) {
    return "is at or above my highest role";
  }

  return null;
}
