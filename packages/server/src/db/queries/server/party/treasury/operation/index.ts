import type { Pool, PoolClient } from "pg";
import type { PartyMemberRank } from "@createrington/shared/party";
import type {
  TreasuryOperationKind,
  TreasurySource,
} from "@createrington/shared/treasury";
import { ServerPartyTreasuryOperationBaseQueries } from "@/generated/db/server_party_treasury_operation.queries";

export interface TreasuryOperationClaim {
  id: string;
  treasuryId: number;
  kind: TreasuryOperationKind;
  requestHash: string;
  source: TreasurySource;
  actorUuid: string | null;
  actorRank: PartyMemberRank | null;
  blockId: string | null;
  blockDimension: string | null;
  blockX: number | null;
  blockY: number | null;
  blockZ: number | null;
}

/**
 * Queries over the requests that change a treasury and the receipts they leave.
 */
export class ServerPartyTreasuryOperationQueries extends ServerPartyTreasuryOperationBaseQueries {
  constructor(db: Pool | PoolClient) {
    super(db);
  }

  /**
   * Claims an operation id for the calling transaction. A concurrent claim of
   * the same id blocks on the primary key until the holder commits or rolls
   * back.
   *
   * @returns true when the id was free, false when an operation already holds it
   */
  async claim(claim: TreasuryOperationClaim): Promise<boolean> {
    const result = await this.runQuery(
      "claim treasury operation",
      `INSERT INTO ${this.table} (
        id, treasury_id, kind, request_hash, source, actor_uuid, actor_rank,
        block_id, block_dimension, block_x, block_y, block_z
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT (id) DO NOTHING
      RETURNING id`,
      [
        claim.id,
        claim.treasuryId,
        claim.kind,
        claim.requestHash,
        claim.source,
        claim.actorUuid,
        claim.actorRank,
        claim.blockId,
        claim.blockDimension,
        claim.blockX,
        claim.blockY,
        claim.blockZ,
      ],
    );

    return result.rows.length === 1;
  }
}
