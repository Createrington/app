import { db, Q } from "@/db/pool";
import { DatabaseTable } from "@/generated/db";
import type {
  PlayerStrike,
  StrikeClassification,
} from "@createrington/shared/db";
import { BasePlayerRepository, type PlayerIdentifier } from "../base";
import { ConflictError } from "@/errors";

/**
 * Player strike lifecycle: issue, pardon, and per-player history and statistics.
 * Each mutation writes a paired admin_log_action entry in the same DB
 * transaction.
 */
export class PlayerStrikeRepository extends BasePlayerRepository {
  /** Issue a new strike and write its admin_log_action entry in one transaction. */
  async issue(
    identifier: PlayerIdentifier,
    data: {
      classification: StrikeClassification;
      description: string;
      severity: 1 | 2 | 3 | 4 | 5;
      serverId?: number;
      metadata?: Record<string, unknown>;
    },
    adminDiscordId: string,
    adminUsername: string,
  ): Promise<PlayerStrike> {
    const uuid = await this.resolvePlayerUuid(identifier);
    const player = await Q.player.get({ minecraftUuid: uuid });

    return await db.inTransaction(async (tx) => {
      const strike = await tx.player.strike.createAndReturn({
        playerMinecraftUuid: uuid,
        classification: data.classification,
        description: data.description,
        severity: data.severity,
        issuedByDiscordId: adminDiscordId,
        issuedByUsername: adminUsername,
        serverId: data.serverId,
        metadata: data.metadata || {},
      });

      await tx.admin.log.action.create({
        adminDiscordId,
        adminUsername,
        actionType: "strike_issued",
        targetPlayerUuid: uuid,
        targetPlayerName: player.minecraftUsername,
        tableName: DatabaseTable.PLAYER_STRIKE.TABLE,
        fieldName: DatabaseTable.PLAYER_STRIKE.FIELDS.CLASSIFICATION,
        oldValue: null,
        newValue: data.classification,
        reason: data.description,
        serverId: data.serverId,
        metadata: {
          strikeId: strike.id,
          severity: data.severity,
        },
      });

      logger.info(
        `Strike #${strike.id} issued to ${player.minecraftUsername} (${uuid}) by ${adminUsername}: ${data.classification}`,
      );

      return strike;
    });
  }

  /** Pardon a strike by ID; throws if it was already removed, also when two removals race. */
  async remove(
    strikeId: number,
    adminDiscordId: string,
    adminUsername: string,
    reason: string,
  ): Promise<PlayerStrike> {
    return await db.inTransaction(async (tx) => {
      const [strike] = await tx.player.strike.updateAllAndReturn(
        {
          removed: true,
          removedByDiscordId: adminDiscordId,
          removedByUsername: adminUsername,
          removedAt: new Date(),
          removalReason: reason,
        },
        { id: strikeId, removed: false },
      );
      if (!strike) {
        await tx.player.strike.get({ id: strikeId });
        throw new ConflictError(`Strike #${strikeId} has already been removed`);
      }

      const player = await tx.player.get({
        minecraftUuid: strike.playerMinecraftUuid,
      });

      await tx.admin.log.action.create({
        adminDiscordId,
        adminUsername,
        actionType: "strike_removed",
        targetPlayerUuid: strike.playerMinecraftUuid,
        targetPlayerName: player.minecraftUsername,
        tableName: DatabaseTable.PLAYER_STRIKE.TABLE,
        fieldName: DatabaseTable.PLAYER_STRIKE.FIELDS.REMOVED,
        oldValue: "false",
        newValue: "true",
        reason,
        serverId: strike.serverId || undefined,
        metadata: {
          strikeId,
          originalClassification: strike.classification,
          originalSeverity: strike.severity,
        },
      });

      logger.info(
        `Strike #${strikeId} removed for ${player.minecraftUsername} by ${adminUsername}: ${reason}`,
      );

      return strike;
    });
  }

  /** Full strike history for a player; pass includeRemoved: false to skip removed strikes. */
  async getHistory(
    identifier: PlayerIdentifier,
    options: { includeRemoved?: boolean } = {},
  ): Promise<PlayerStrike[]> {
    const uuid = await this.resolvePlayerUuid(identifier);
    return await Q.player.strike.getStrikeHistory(uuid, options);
  }
}
