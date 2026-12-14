import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import type { ServerPartyTreasury } from "@createrington/shared/db";
import type { PartyMemberRank } from "@createrington/shared/party";
import type {
  TreasuryOperationKind,
  TreasurySource,
  TreasuryStatus,
  TreasuryTransactionType,
} from "@createrington/shared/treasury";
import { db, Q } from "@/db/pool";
import { releaseSavepoint, rollbackToSavepoint, savepoint } from "@/db/utils";
import { BalanceUtils } from "@/db/utils/balance";
import { AppError } from "@/errors";
import type { DatabaseQueries } from "@/generated/db";
import type { BalanceRepository } from "@/db/repositories/balance";

const OPERATION_SAVEPOINT = "treasury_operation";

export const TREASURY_ERROR_CODES = {
  archived: "TREASURY_ARCHIVED",
  closing: "TREASURY_CLOSING",
  notClosing: "TREASURY_NOT_CLOSING",
  full: "TREASURY_FULL",
  insufficientFunds: "INSUFFICIENT_FUNDS",
  ownerOnly: "TREASURY_OWNER_ONLY",
  operationMismatch: "OPERATION_MISMATCH",
  operationInProgress: "OPERATION_IN_PROGRESS",
} as const;

export interface TreasuryActor {
  uuid: string;
  rank: PartyMemberRank;
}

export interface TreasuryBlock {
  id: string | null;
  dimension: string;
  x: number;
  y: number;
  z: number;
}

export interface TreasuryRequest {
  operationId: string;
  serverId: number;
  teamId: string;
  teamName: string;
  actor?: TreasuryActor;
  block?: TreasuryBlock;
}

export interface TreasuryState {
  teamId: string;
  balance: number;
  officerSpending: boolean;
  status: TreasuryStatus;
  revision: number;
}

export interface TreasuryAccount extends TreasuryState {
  name: string;
}

export interface TreasuryFailure {
  success: false;
  message: string;
  playerMessage?: string;
  code?: string;
}

export type TreasuryResult<T> = { success: true; data: T } | TreasuryFailure;

export interface TreasuryOutcome<T> {
  statusCode: number;
  replayed: boolean;
  result: TreasuryResult<T>;
}

export interface TreasuryChange {
  treasury: TreasuryState;
}

export interface TreasuryContribution extends TreasuryChange {
  amount: number;
  playerBalance: number;
}

export interface TreasuryCashDeposit extends TreasuryChange {
  amount: number;
}

export interface TreasuryDissolution extends TreasuryChange {
  forfeited: number;
}

export interface TreasuryHistoryItem {
  id: number;
  operationId: string;
  type: TreasuryTransactionType;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  purpose: string | null;
  officerSpending: boolean | null;
  source: TreasurySource;
  actorUuid: string | null;
  actorName: string | null;
  actorRank: PartyMemberRank | null;
  createdAt: Date;
}

export interface TreasuryReceiptEntry {
  type: TreasuryTransactionType;
  amount: number;
  balanceAfter: number;
}

export interface TreasuryReceipt {
  operationId: string;
  kind: TreasuryOperationKind;
  statusCode: number;
  result: TreasuryResult<unknown>;
  entries: TreasuryReceiptEntry[];
  createdAt: Date;
}

type Work<T> = (
  tx: DatabaseQueries,
  treasury: ServerPartyTreasury,
) => Promise<T>;

function treasuryError(
  statusCode: number,
  code: string,
  message: string,
  playerMessage: string,
): AppError {
  return new AppError(message, statusCode, true, undefined, {
    code,
    playerMessage,
  });
}

function isOperationalFailure(error: unknown): error is AppError {
  return (
    error instanceof AppError && error.isOperational && error.statusCode < 500
  );
}

function isStoredResult(value: unknown): value is TreasuryResult<unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { success?: unknown }).success === "boolean"
  );
}

function toState(treasury: ServerPartyTreasury): TreasuryState {
  return {
    teamId: treasury.teamId,
    balance: BalanceUtils.fromStorage(treasury.balance),
    officerSpending: treasury.officerSpending,
    status: treasury.status,
    revision: treasury.revision,
  };
}

function hashRequest(
  kind: TreasuryOperationKind,
  source: TreasurySource,
  request: TreasuryRequest,
  payload: Record<string, unknown>,
): string {
  const { block } = request;

  return createHash("sha256")
    .update(
      JSON.stringify({
        kind,
        source,
        serverId: request.serverId,
        teamId: request.teamId,
        actorUuid: request.actor?.uuid ?? null,
        block: block
          ? [block.id, block.dimension, block.x, block.y, block.z]
          : null,
        payload,
      }),
    )
    .digest("hex");
}

function requireNotArchived(treasury: ServerPartyTreasury): void {
  if (treasury.status === "archived") {
    throw treasuryError(
      409,
      TREASURY_ERROR_CODES.archived,
      `Treasury of team ${treasury.teamId} is archived`,
      "This team's Treasury is closed.",
    );
  }
}

function requireOpen(treasury: ServerPartyTreasury): void {
  requireNotArchived(treasury);
  if (treasury.status === "closing") {
    throw treasuryError(
      409,
      TREASURY_ERROR_CODES.closing,
      `Treasury of team ${treasury.teamId} is closing`,
      "This team is being disbanded, its Treasury accepts nothing new.",
    );
  }
}

function requireRoom(treasury: ServerPartyTreasury, amount: number): void {
  if (BalanceUtils.wouldOverflow(treasury.balance, amount)) {
    throw treasuryError(
      400,
      TREASURY_ERROR_CODES.full,
      `Treasury of team ${treasury.teamId} cannot hold ${amount} more`,
      "The Treasury can't hold that much money.",
    );
  }
}

/**
 * Shared money accounts of FTB Teams parties. Every change runs as one
 * operation: the account row is locked (and created on first use), the caller's
 * operation id is claimed, and the balances, ledger rows and stored answer
 * commit together. Repeating an operation id returns the stored answer without
 * changing anything; the same id with a different request, or from a different
 * block, is rejected. The team name and the actor's rank are not part of that
 * comparison, so a retry after a rename or a rank change still finds its answer. A
 * rejection the caller caused (not enough money, closed account) is stored as
 * the operation's answer too, so a retry of it needs a new id. Team id, team
 * name and the actor's rank are taken as the game server asserts them; the
 * stored name follows only operations that go through, never a repeat or a
 * rejection, and an archived account keeps its last one. Amounts
 * are decimals in and out; storage follows BalanceUtils.
 */
export class TreasuryRepository {
  constructor(private readonly balances: BalanceRepository) {}

  private async capture<T>(
    tx: DatabaseQueries,
    work: () => Promise<T>,
  ): Promise<TreasuryOutcome<T>> {
    const client = tx.getDb() as PoolClient;
    await savepoint(client, OPERATION_SAVEPOINT);

    try {
      const data = await work();
      await releaseSavepoint(client, OPERATION_SAVEPOINT);
      return {
        statusCode: 200,
        replayed: false,
        result: { success: true, data },
      };
    } catch (error) {
      if (!isOperationalFailure(error)) throw error;
      await rollbackToSavepoint(client, OPERATION_SAVEPOINT);
      return {
        statusCode: error.statusCode,
        replayed: false,
        result: {
          success: false,
          message: error.message,
          ...(error.playerMessage
            ? { playerMessage: error.playerMessage }
            : {}),
          ...(error.code ? { code: error.code } : {}),
        },
      };
    }
  }

  private async replay<T>(
    tx: DatabaseQueries,
    operationId: string,
    treasuryId: number,
    requestHash: string,
  ): Promise<TreasuryOutcome<T>> {
    const stored = await tx.server.party.treasury.operation.get({
      id: operationId,
    });

    if (
      stored.treasuryId !== treasuryId ||
      stored.requestHash !== requestHash
    ) {
      throw treasuryError(
        409,
        TREASURY_ERROR_CODES.operationMismatch,
        `Operation ${operationId} was already used with a different request`,
        "That request could not be repeated.",
      );
    }
    if (stored.statusCode === null || !isStoredResult(stored.response)) {
      throw treasuryError(
        409,
        TREASURY_ERROR_CODES.operationInProgress,
        `Operation ${operationId} is still being processed`,
        "That request is still being processed.",
      );
    }

    logger.info(`Replayed treasury operation ${operationId}`);
    return {
      statusCode: stored.statusCode,
      replayed: true,
      result: stored.response as TreasuryResult<T>,
    };
  }

  private async run<T>(
    kind: TreasuryOperationKind,
    source: TreasurySource,
    request: TreasuryRequest,
    payload: Record<string, unknown>,
    work: Work<T>,
  ): Promise<TreasuryOutcome<T>> {
    const requestHash = hashRequest(kind, source, request, payload);

    return db.inTransaction(async (tx) => {
      const treasury = await tx.server.party.treasury.lock({
        serverId: request.serverId,
        teamId: request.teamId,
        name: request.teamName,
      });

      const claimed = await tx.server.party.treasury.operation.claim({
        id: request.operationId,
        treasuryId: treasury.id,
        kind,
        requestHash,
        source,
        actorUuid: request.actor?.uuid ?? null,
        actorRank: request.actor?.rank ?? null,
        blockId: request.block?.id ?? null,
        blockDimension: request.block?.dimension ?? null,
        blockX: request.block?.x ?? null,
        blockY: request.block?.y ?? null,
        blockZ: request.block?.z ?? null,
      });

      if (!claimed) {
        return this.replay<T>(
          tx,
          request.operationId,
          treasury.id,
          requestHash,
        );
      }

      const outcome = await this.capture(tx, async () =>
        work(tx, await this.rename(tx, treasury, request.teamName)),
      );

      await tx.server.party.treasury.operation.update(
        { id: request.operationId },
        { statusCode: outcome.statusCode, response: outcome.result },
      );

      logger.info(
        `Treasury operation ${kind} ${request.operationId} for team ${request.teamId}: ${outcome.statusCode}`,
      );

      return outcome;
    });
  }

  private async rename(
    tx: DatabaseQueries,
    treasury: ServerPartyTreasury,
    name: string,
  ): Promise<ServerPartyTreasury> {
    if (treasury.name === name || treasury.status === "archived") {
      return treasury;
    }
    return tx.server.party.treasury.updateAndReturn(
      { id: treasury.id },
      { name },
    );
  }

  private async post(
    tx: DatabaseQueries,
    treasury: ServerPartyTreasury,
    operationId: string,
    type: TreasuryTransactionType,
    amount: bigint,
    metadata: Record<string, unknown> = {},
  ): Promise<bigint> {
    const balanceAfter = treasury.balance + amount;

    await tx.server.party.treasury.transaction.create({
      treasuryId: treasury.id,
      operationId,
      type,
      amount,
      balanceBefore: treasury.balance,
      balanceAfter,
      metadata,
    });

    return balanceAfter;
  }

  private async setStatus(
    tx: DatabaseQueries,
    treasury: ServerPartyTreasury,
    status: TreasuryStatus,
  ): Promise<TreasuryChange> {
    const updated = await tx.server.party.treasury.updateAndReturn(
      { id: treasury.id },
      { status, revision: treasury.revision + 1 },
    );
    return { treasury: toState(updated) };
  }

  /** Current state of a party's account; a party that never used its Treasury reads as an empty active one. */
  async get(serverId: number, teamId: string): Promise<TreasuryState> {
    const treasury = await Q.server.party.treasury.find({ serverId, teamId });

    return treasury
      ? toState(treasury)
      : {
          teamId,
          balance: 0,
          officerSpending: false,
          status: "active",
          revision: 0,
        };
  }

  /** Every account of a server that is not archived, for reconciling against the live team list. */
  async listOpen(serverId: number): Promise<TreasuryAccount[]> {
    const treasuries = await Q.server.party.treasury.findAll(
      { serverId, status: { $ne: "archived" } },
      { orderBy: "id", orderDirection: "asc" },
    );

    return treasuries.map((treasury) => ({
      ...toState(treasury),
      name: treasury.name,
    }));
  }

  /** History of a party's account, newest first and only entries older than beforeId when given; empty when the party has no account. */
  async getHistory(
    serverId: number,
    teamId: string,
    limit: number,
    beforeId?: number,
  ): Promise<TreasuryHistoryItem[]> {
    const treasury = await Q.server.party.treasury.find({ serverId, teamId });
    if (!treasury) return [];

    const entries = await Q.server.party.treasury.transaction.getHistory(
      treasury.id,
      limit,
      beforeId,
    );

    return entries.map((entry) => ({
      id: entry.id,
      operationId: entry.operationId,
      type: entry.type,
      amount: BalanceUtils.fromStorage(entry.amount),
      balanceBefore: BalanceUtils.fromStorage(entry.balanceBefore),
      balanceAfter: BalanceUtils.fromStorage(entry.balanceAfter),
      purpose: entry.purpose,
      officerSpending:
        typeof entry.metadata.officerSpending === "boolean"
          ? entry.metadata.officerSpending
          : null,
      source: entry.source,
      actorUuid: entry.actorUuid,
      actorName: entry.actorName,
      actorRank: entry.actorRank,
      createdAt: entry.createdAt,
    }));
  }

  /** The stored answer of an operation with the ledger rows it wrote, or null when no such operation committed for that party. */
  async findReceipt(
    serverId: number,
    teamId: string,
    operationId: string,
  ): Promise<TreasuryReceipt | null> {
    const treasury = await Q.server.party.treasury.find({ serverId, teamId });
    if (!treasury) return null;

    const operation = await Q.server.party.treasury.operation.find({
      id: operationId,
    });
    if (
      !operation ||
      operation.treasuryId !== treasury.id ||
      operation.statusCode === null ||
      !isStoredResult(operation.response)
    ) {
      return null;
    }

    const entries = await Q.server.party.treasury.transaction.findAll(
      { operationId },
      { orderBy: "id", orderDirection: "asc" },
    );

    return {
      operationId,
      kind: operation.kind,
      statusCode: operation.statusCode,
      result: operation.response,
      entries: entries.map((entry) => ({
        type: entry.type,
        amount: BalanceUtils.fromStorage(entry.amount),
        balanceAfter: BalanceUtils.fromStorage(entry.balanceAfter),
      })),
      createdAt: operation.createdAt,
    };
  }

  /** Moves money from the acting player's own balance into the team's account, writing paired rows in both ledgers. */
  async contribute(
    request: TreasuryRequest & { actor: TreasuryActor },
    amount: number,
  ): Promise<TreasuryOutcome<TreasuryContribution>> {
    return this.run(
      "contribute_bank",
      "block",
      request,
      { amount },
      async (tx, treasury) => {
        requireOpen(treasury);
        requireRoom(treasury, amount);

        let playerBalance: number;
        try {
          playerBalance = await this.balances.deduct(
            request.actor.uuid,
            amount,
            `Contribution to ${treasury.name}`,
            "treasury_contribution",
            {
              idempotencyKey: request.operationId,
              metadata: { treasuryId: treasury.id, teamId: treasury.teamId },
              tx,
            },
          );
        } catch (error) {
          if (
            error instanceof Error &&
            error.message.includes("Insufficient balance")
          ) {
            throw treasuryError(
              400,
              TREASURY_ERROR_CODES.insufficientFunds,
              `Player ${request.actor.uuid} cannot cover a contribution of ${amount}`,
              "You don't have enough money for that.",
            );
          }
          throw error;
        }

        const balance = await this.post(
          tx,
          treasury,
          request.operationId,
          "contribution_bank",
          BalanceUtils.toStorage(amount),
        );
        const updated = await tx.server.party.treasury.updateAndReturn(
          { id: treasury.id },
          { balance },
        );

        return { amount, playerBalance, treasury: toState(updated) };
      },
    );
  }

  /** Credits physical bills a Treasury block accepted, by hand (with an actor) or from a conveyor (without one). */
  async depositCash(
    request: TreasuryRequest & { block: TreasuryBlock },
    amount: number,
  ): Promise<TreasuryOutcome<TreasuryCashDeposit>> {
    return this.run(
      "deposit_cash",
      request.actor ? "block" : "automation",
      request,
      { amount },
      async (tx, treasury) => {
        requireOpen(treasury);
        requireRoom(treasury, amount);

        const balance = await this.post(
          tx,
          treasury,
          request.operationId,
          "contribution_cash",
          BalanceUtils.toStorage(amount),
        );
        const updated = await tx.server.party.treasury.updateAndReturn(
          { id: treasury.id },
          { balance },
        );

        return { amount, treasury: toState(updated) };
      },
    );
  }

  /** Lets the owner turn officer buying on or off; anyone else is rejected, and an unchanged value writes nothing. */
  async setOfficerSpending(
    request: TreasuryRequest & { actor: TreasuryActor },
    enabled: boolean,
  ): Promise<TreasuryOutcome<TreasuryChange>> {
    return this.run(
      "set_officer_spending",
      "block",
      request,
      { enabled },
      async (tx, treasury) => {
        requireOpen(treasury);

        if (request.actor.rank !== "owner") {
          throw treasuryError(
            403,
            TREASURY_ERROR_CODES.ownerOnly,
            `Player ${request.actor.uuid} is not the owner of team ${treasury.teamId}`,
            "Only the team owner can change who may spend.",
          );
        }
        if (treasury.officerSpending === enabled) {
          return { treasury: toState(treasury) };
        }

        await this.post(
          tx,
          treasury,
          request.operationId,
          "permission_change",
          0n,
          { officerSpending: enabled },
        );
        const updated = await tx.server.party.treasury.updateAndReturn(
          { id: treasury.id },
          { officerSpending: enabled, revision: treasury.revision + 1 },
        );

        return { treasury: toState(updated) };
      },
    );
  }

  /** Marks an active account as closing once a disband is confirmed: from then on it accepts nothing new. */
  async beginDissolution(
    request: TreasuryRequest,
  ): Promise<TreasuryOutcome<TreasuryChange>> {
    return this.run(
      "begin_dissolution",
      "system",
      request,
      {},
      async (tx, treasury) => {
        requireOpen(treasury);
        return this.setStatus(tx, treasury, "closing");
      },
    );
  }

  /** Returns a closing account to active when the disband did not go through. */
  async cancelDissolution(
    request: TreasuryRequest,
  ): Promise<TreasuryOutcome<TreasuryChange>> {
    return this.run(
      "cancel_dissolution",
      "system",
      request,
      {},
      async (tx, treasury) => {
        if (treasury.status !== "closing") {
          throw treasuryError(
            409,
            TREASURY_ERROR_CODES.notClosing,
            `Treasury of team ${treasury.teamId} is ${treasury.status}, not closing`,
            "This team is not being disbanded.",
          );
        }
        return this.setStatus(tx, treasury, "active");
      },
    );
  }

  /** Archives an active or closing account for good; whatever it still holds is forfeited and leaves circulation. */
  async dissolve(
    request: TreasuryRequest,
  ): Promise<TreasuryOutcome<TreasuryDissolution>> {
    return this.run("dissolve", "system", request, {}, async (tx, treasury) => {
      requireNotArchived(treasury);

      if (treasury.balance > 0n) {
        await this.post(
          tx,
          treasury,
          request.operationId,
          "forfeit",
          -treasury.balance,
        );
      }
      const updated = await tx.server.party.treasury.updateAndReturn(
        { id: treasury.id },
        {
          balance: 0n,
          status: "archived",
          archivedAt: new Date(),
          revision: treasury.revision + 1,
        },
      );

      return {
        forfeited: BalanceUtils.fromStorage(treasury.balance),
        treasury: toState(updated),
      };
    });
  }
}
