import type { Pool, PoolClient } from "pg";
import type { PartyMemberRank } from "@createrington/shared/party";
import type {
  TreasurySource,
  TreasuryTransactionType,
} from "@createrington/shared/treasury";
import type { CamelCaseKeys } from "@createrington/shared/types";
import { ServerPartyTreasuryTransactionBaseQueries } from "@/generated/db/server_party_treasury_transaction.queries";

export interface TreasuryHistoryRow {
  id: number;
  operation_id: string;
  type: TreasuryTransactionType;
  amount: bigint;
  balance_before: bigint;
  balance_after: bigint;
  purpose: string | null;
  metadata: Record<string, unknown>;
  source: TreasurySource;
  actor_uuid: string | null;
  actor_name: string | null;
  actor_rank: PartyMemberRank | null;
  created_at: Date;
}

export type TreasuryHistoryEntry = CamelCaseKeys<TreasuryHistoryRow>;

/**
 * Queries over the append-only history of a treasury.
 */
export class ServerPartyTreasuryTransactionQueries extends ServerPartyTreasuryTransactionBaseQueries {
  constructor(db: Pool | PoolClient) {
    super(db);
  }

  /**
   * History of a treasury, newest first, with the actor and source of each
   * entry's operation. beforeId continues after an entry already read: only
   * older entries come back, so entries posted meanwhile never shift a page.
   */
  async getHistory(
    treasuryId: number,
    limit: number,
    beforeId?: number,
  ): Promise<TreasuryHistoryEntry[]> {
    const params: number[] = [treasuryId, limit];
    if (beforeId !== undefined) params.push(beforeId);

    const result = await this.runQuery<TreasuryHistoryRow>(
      "get treasury history",
      `SELECT
        t.id,
        t.operation_id,
        t.type,
        t.amount,
        t.balance_before,
        t.balance_after,
        t.purpose,
        t.metadata,
        o.source,
        o.actor_uuid,
        p.minecraft_username AS actor_name,
        o.actor_rank,
        t.created_at
      FROM ${this.table} t
      JOIN server_party_treasury_operation o ON o.id = t.operation_id
      LEFT JOIN player p ON p.minecraft_uuid = o.actor_uuid
      WHERE t.treasury_id = $1
        ${beforeId !== undefined ? "AND t.id < $3" : ""}
      ORDER BY t.id DESC
      LIMIT $2`,
      params,
    );
    return this.mapRowsToEntities(result.rows);
  }
}
