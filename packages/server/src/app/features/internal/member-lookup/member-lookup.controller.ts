import { getValidated } from "@/app/middleware/validation.middleware";
import { respondSuccess } from "@/app/middleware/api-envelope";
import config from "@/config";
import { Q } from "@/db";
import type { Request, Response } from "express";
import type { MemberLookupBody } from "./member-lookup.schemas";

export class InternalMemberLookupController {
  static async lookup(_req: Request, res: Response): Promise<void> {
    const {
      body: { discordId },
    } = getValidated<{ body: MemberLookupBody }>(res);

    const player = await Q.player.find({ discordId });
    if (!player) {
      respondSuccess(res, { data: { isMember: false } });
      return;
    }

    respondSuccess(res, {
      data: {
        isMember: true,
        playerId: player.minecraftUuid,
        minecraftUsername: player.minecraftUsername,
        isOwner: discordId === config.app.auth.owner.discordId,
      },
    });
  }
}
