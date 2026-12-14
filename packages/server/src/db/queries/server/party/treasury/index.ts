import type { Pool, PoolClient } from "pg";
import type { ServerPartyTreasury } from "@createrington/shared/db";
import { ServerPartyTreasuryBaseQueries } from "@/generated/db/server_party_treasury.queries";

/**
 * Queries over the shared money accounts of FTB Teams parties.
 */
export class ServerPartyTreasuryQueries extends ServerPartyTreasuryBaseQueries {
  constructor(db: Pool | PoolClient) {
    super(db);
  }

  /**
   * Returns the account of a party under a row lock, creating it under the
   * given name when the party has none yet. An existing account keeps its
   * name. Must be called on a transaction-bound instance; the lock is held
   * until the surrounding transaction ends, so every change to one account
   * runs one at a time.
   */
  async lock(params: {
    serverId: number;
    teamId: string;
    name: string;
  }): Promise<ServerPartyTreasury> {
    await this.runQuery(
      "create treasury on first use",
      `INSERT INTO ${this.table} (server_id, team_id, name)
      VALUES ($1, $2, $3)
      ON CONFLICT (server_id, team_id) DO NOTHING`,
      [params.serverId, params.teamId, params.name],
    );

    const rows = await this.raw(
      `SELECT *
      FROM ${this.table}
      WHERE server_id = $1 AND team_id = $2
      FOR UPDATE`,
      [params.serverId, params.teamId],
    );
    return rows[0];
  }
}
