import type { Pool, PoolClient } from "pg";
import { PlayerStrikeBaseQueries } from "@/generated/db/player_strike.queries";
import type { PlayerStrike } from "@createrington/shared/db";
import type { Granularity } from "@/db/utils";

/**
 * Custom queries for player_strike table
 *
 * - Active vs removed strike tracking
 * - Statistics by classification, severity, and time period
 * - Bulk active strike counts for list views
 * - Moderator-scoped queries
 */
export class PlayerStrikeQueries extends PlayerStrikeBaseQueries {
  constructor(db: Pool | PoolClient) {
    super(db);
  }

  /**
   * Get strike counts grouped by time period with classification breakdown
   *
   * Queries per-period + per-classification counts, then aggregates
   * in JS to build a nested { total, byClassification } structure.
   *
   * @param start - Start of the date range (inclusive)
   * @param end - End of the date range (exclusive)
   * @param granularity - Bucketing interval: "day", "week", or "month"
   * @returns Array of periods with total count and classification-keyed breakdown
   */
  async getCountsByPeriod(
    start: Date,
    end: Date,
    granularity: Granularity = "day",
  ): Promise<
    Array<{
      period: string;
      total: number;
      byClassification: Record<string, number>;
    }>
  > {
    const rawQuery = `
        SELECT
          DATE_TRUNC($3, issued_at)::text AS period,
          classification,
          COUNT(*)::int AS count
        FROM ${this.table}
        WHERE issued_at >= $1 AND issued_at < $2
        GROUP BY 1, classification
        ORDER BY 1`;

    const result = await this.runQuery<{
      period: string;
      classification: string;
      count: number;
    }>("get strike counts by period", rawQuery, [start, end, granularity]);

    const periodMap = new Map<
      string,
      { total: number; byClassification: Record<string, number> }
    >();

    for (const row of result.rows) {
      if (!periodMap.has(row.period)) {
        periodMap.set(row.period, { total: 0, byClassification: {} });
      }
      const entry = periodMap.get(row.period)!;
      entry.total += row.count;
      entry.byClassification[row.classification] = row.count;
    }

    return Array.from(periodMap.entries()).map(([period, data]) => ({
      period,
      ...data,
    }));
  }

  /**
   * Get severity distribution for active (non-removed) strikes
   *
   * @returns Array of severity levels (1-5) with their active strike counts
   */
  async getSeverityDistribution(): Promise<
    Array<{ severity: number; count: number }>
  > {
    const query = `
      SELECT severity, COUNT(*)::int AS count
      FROM ${this.table}
      WHERE removed = false
      GROUP BY severity
      ORDER BY severity`;

    const result = await this.runQuery<{ severity: number; count: number }>(
      "get severity distribution",
      query,
    );
    return result.rows;
  }

  /**
   * Get active strike counts for multiple players in a single query
   *
   * @param playerUuids - Array of player UUIDs to get counts for
   * @returns Promise resolving to a map of UUID -> active strike count
   */
  async getActiveStrikeCounts(
    playerUUids: string[],
  ): Promise<Record<string, number>> {
    if (playerUUids.length === 0) return {};

    const counts = await this.countBy("playerMinecraftUuid", {
      playerMinecraftUuid: { $in: playerUUids },
      removed: false,
    });
    return Object.fromEntries(
      playerUUids.map((uuid) => [uuid, counts.get(uuid) ?? 0]),
    );
  }

  /**
   * Get complete strike history for a player (including removed)
   *
   * @param playerMinecraftUuid - Player Minecraft UUID to get all strikes for
   * @param options.includeRemoved - Whether to include removed strikes (default: true)
   * @returns Promise resolving to an array of player strikes
   */
  async getStrikeHistory(
    playerMinecraftUuid: string,
    { includeRemoved = true }: { includeRemoved?: boolean } = {},
  ): Promise<PlayerStrike[]> {
    const filters = includeRemoved
      ? { playerMinecraftUuid }
      : { playerMinecraftUuid, removed: false };

    return await this.findAll(filters, {
      orderBy: "issuedAt",
      orderDirection: "desc",
    });
  }
}
