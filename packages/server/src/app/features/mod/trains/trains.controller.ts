import { escapeMarkdown, roleMention, userMention } from "discord.js";
import { getValidated } from "@/app/middleware/validation.middleware";
import { respondSuccess } from "@/app/middleware/api-envelope";
import { Q } from "@/db";
import { Discord } from "@/discord/constants";
import { createEmbed } from "@/discord/embeds";
import { EmbedColors } from "@/discord/embeds/colors";
import type { Request, Response } from "express";
import type { TrainCrashBody } from "./trains.schemas";

const FIELD_MAX = 1024;

function joinWithinLimit(names: string[]): string {
  const shown: string[] = [];
  let length = 0;
  for (const [index, name] of names.entries()) {
    const remaining = names.length - index - 1;
    const suffix = remaining > 0 ? `, and ${remaining} more` : "";
    const separator = shown.length > 0 ? 2 : 0;
    if (length + separator + name.length + suffix.length > FIELD_MAX) {
      return `${shown.join(", ")}, and ${names.length - shown.length} more`;
    }
    shown.push(name);
    length += separator + name.length;
  }
  return shown.join(", ");
}

export class TrainsController {
  static async reportCrash(_req: Request, res: Response): Promise<void> {
    const {
      trainId,
      trainName,
      speed,
      carriageCount,
      position,
      dimension,
      timestamp,
      owner,
      driverUuid,
      passengers,
      backwardsDriver,
    } = getValidated<{ body: TrainCrashBody }>(res).body;

    const allUuids = new Set<string>();
    if (owner) allUuids.add(owner);
    if (driverUuid) allUuids.add(driverUuid);
    if (backwardsDriver) allUuids.add(backwardsDriver.uuid);
    for (const p of passengers ?? []) allUuids.add(p.uuid);

    const displayMap = new Map<string, string>();
    if (allUuids.size > 0) {
      const players = await Q.player.findAll({
        minecraftUuid: { $in: [...allUuids] },
      });
      for (const p of players) {
        const username = escapeMarkdown(p.minecraftUsername);
        const display = p.discordId
          ? `${username} (${userMention(p.discordId)})`
          : username;
        displayMap.set(p.minecraftUuid, display);
      }
    }

    const resolveName = (uuid: string, fallbackName?: string) =>
      displayMap.get(uuid) ??
      (fallbackName ? escapeMarkdown(fallbackName) : uuid);

    const dimensionName = dimension?.split(":").pop() ?? dimension ?? "Unknown";
    const formattedSpeed = speed?.toFixed(1) ?? "Unknown";
    const positionStr = position
      ? `${Math.round(position.x)}, ${Math.round(position.y)}, ${Math.round(position.z)}`
      : "Unknown";
    const crashTime = timestamp
      ? `<t:${Math.floor(timestamp / 1000)}:R>`
      : "Unknown";

    const displayTrainName = escapeMarkdown(trainName || trainId, {
      maskedLink: true,
    });
    const driver = passengers?.find((p) => p.isDriver);
    const riderList = passengers?.filter((p) => !p.isDriver) ?? [];

    const embed = createEmbed()
      .title("Train Crash")
      .color(EmbedColors.Warning)
      .field("Train", displayTrainName, true)
      .field("Speed", formattedSpeed, true)
      .field("Carriages", String(carriageCount ?? "?"), true)
      .field("Position", positionStr, true)
      .field("Dimension", dimensionName, true)
      .field("Time", crashTime, true);

    if (driver) {
      embed.field("Driver", resolveName(driver.uuid, driver.name), true);
    } else if (driverUuid) {
      embed.field("Driver", resolveName(driverUuid), true);
    }

    if (backwardsDriver) {
      embed.field(
        "Backwards Driver",
        resolveName(backwardsDriver.uuid, backwardsDriver.name),
        true,
      );
    }

    if (riderList.length > 0) {
      const names = joinWithinLimit(
        riderList.map((p) => resolveName(p.uuid, p.name)),
      );
      embed.field("Passengers", names, false);
    }

    if (owner) {
      embed.field("Owner", resolveName(owner), true);
    }

    embed.footer(`ID: ${trainId}`).timestamp(timestamp ?? Date.now());

    await Discord.Messages.send({
      channelId: Discord.Channels.railsNSails.NOTIFICATIONS,
      content: `||${roleMention(Discord.Roles.RAILSNSAILSNOTIFICATIONS)}||`,
      allowedMentions: { roles: [Discord.Roles.RAILSNSAILSNOTIFICATIONS] },
      embeds: embed.build(),
    });

    logger.info(`Train crash reported: ${trainName || trainId} (${trainId})`);

    respondSuccess(res, {
      message: `Train crash reported: ${trainName || trainId} (${trainId})`,
    });
  }
}
