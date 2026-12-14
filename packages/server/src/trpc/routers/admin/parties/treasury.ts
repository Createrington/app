import { z } from "zod";
import { TREASURY_OPERATION_OUTCOMES } from "@createrington/shared/treasury";
import { Q } from "@/db";
import { BalanceUtils } from "@/db/utils/balance";
import { adminProcedure, router } from "@/trpc/trpc";
import { id, paginateQuery, paginationInput } from "@/trpc/utils";

const OUTCOME_STATUS = {
  applied: { $lt: 400 },
  rejected: { $gte: 400 },
} as const;

function readFailure(response: Record<string, unknown> | null) {
  if (!response || response.success !== false) return null;
  return {
    message: typeof response.message === "string" ? response.message : "",
    code: typeof response.code === "string" ? response.code : null,
  };
}

export const adminPartiesTreasuryRouter = router({
  list: adminProcedure
    .meta({
      description:
        "Every treasury account of a server, archived ones included, with its balance and state",
    })
    .input(z.object({ serverId: id() }))
    .query(async ({ input }) => {
      const treasuries = await Q.server.party.treasury.findAll(
        { serverId: input.serverId },
        { orderBy: "name", orderDirection: "asc" },
      );

      return treasuries.map((treasury) => ({
        id: treasury.id,
        teamId: treasury.teamId,
        name: treasury.name,
        balance: BalanceUtils.fromStorage(treasury.balance),
        officerSpending: treasury.officerSpending,
        status: treasury.status,
        revision: treasury.revision,
        createdAt: treasury.createdAt,
        archivedAt: treasury.archivedAt,
      }));
    }),

  operations: router({
    list: adminProcedure
      .meta({
        description:
          "Every request the game server sent to a treasury, newest first, with the answer it got and the ledger rows it wrote",
      })
      .input(
        z.object({
          treasuryId: id(),
          outcome: z.enum(TREASURY_OPERATION_OUTCOMES).optional(),
          ...paginationInput(),
        }),
      )
      .query(async ({ input }) => {
        const { rows, pagination } = await paginateQuery(
          Q.server.party.treasury.operation,
          {
            treasuryId: input.treasuryId,
            statusCode: input.outcome && OUTCOME_STATUS[input.outcome],
          },
          input,
          {
            orderBy: [
              { field: "createdAt", direction: "desc" },
              { field: "id", direction: "desc" },
            ],
          },
        );

        const operationIds = rows.map((operation) => operation.id);
        const actorUuids = [
          ...new Set(
            rows.flatMap((operation) =>
              operation.actorUuid ? [operation.actorUuid] : [],
            ),
          ),
        ];
        const [entries, actors] = await Promise.all([
          operationIds.length > 0
            ? Q.server.party.treasury.transaction.findAll(
                { operationId: { $in: operationIds } },
                { orderBy: "id", orderDirection: "asc" },
              )
            : [],
          actorUuids.length > 0
            ? Q.player.findAll({ minecraftUuid: { $in: actorUuids } })
            : [],
        ]);
        const actorNames = new Map(
          actors.map((actor) => [actor.minecraftUuid, actor.minecraftUsername]),
        );

        const items = rows.map((operation) => ({
          id: operation.id,
          kind: operation.kind,
          source: operation.source,
          actorUuid: operation.actorUuid,
          actorName: operation.actorUuid
            ? (actorNames.get(operation.actorUuid) ?? null)
            : null,
          actorRank: operation.actorRank,
          block:
            operation.blockDimension !== null &&
            operation.blockX !== null &&
            operation.blockY !== null &&
            operation.blockZ !== null
              ? {
                  dimension: operation.blockDimension,
                  x: operation.blockX,
                  y: operation.blockY,
                  z: operation.blockZ,
                }
              : null,
          statusCode: operation.statusCode,
          failure: readFailure(operation.response),
          entries: entries
            .filter((entry) => entry.operationId === operation.id)
            .map((entry) => ({
              id: entry.id,
              type: entry.type,
              amount: BalanceUtils.fromStorage(entry.amount),
              balanceBefore: BalanceUtils.fromStorage(entry.balanceBefore),
              balanceAfter: BalanceUtils.fromStorage(entry.balanceAfter),
              purpose: entry.purpose,
              officerSpending:
                typeof entry.metadata.officerSpending === "boolean"
                  ? entry.metadata.officerSpending
                  : null,
            })),
          createdAt: operation.createdAt,
        }));

        return { items, pagination };
      }),
  }),
});
