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
   * Returns the account of a party under a row lock, creating it when the party
   * has none yet, and stores the name the game server reported. Must be called
   * on a transaction-bound instance; the lock is held until the surrounding
   * transaction ends, so every change to one account runs one at a time.
   */
  async lock(params: {
    serverId: number;
    teamId: string;
    name: string;
  }): Promise<ServerPartyTreasury> {
    const rows = await this.raw(
      `INSERT INTO ${this.table} (server_id, team_id, name)
      VALUES ($1, $2, $3)
      ON CONFLICT (server_id, team_id) DO UPDATE SET name = EXCLUDED.name
      RETURNING *`,
      [params.serverId, params.teamId, params.name],
    );
    return rows[0];
  }
}
