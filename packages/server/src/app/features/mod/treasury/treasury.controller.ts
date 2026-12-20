import { respondSuccess } from "@/app/middleware/api-envelope";
import { getAuthedPlayer } from "@/app/middleware/mod-jwt.middleware";
import { getValidated } from "@/app/middleware/validation.middleware";
import { treasuryRepo } from "@/db";
import type {
  TreasuryBlock,
  TreasuryOutcome,
  TreasuryRequest,
} from "@/db/repositories/treasury";
import { AppError } from "@/errors";
import { formatMoney } from "@createrington/shared/format";
import type { Request, Response } from "express";
import { resolveServerId } from "@/app/features/mod/shared/resolve-server-id";
import type {
  TreasuryAccountsQuery,
  TreasuryAutomatedDepositBody,
  TreasuryContributeBody,
  TreasuryDissolutionBody,
  TreasuryHistoryQuery,
  TreasuryOfficerSpendingBody,
  TreasuryQuery,
  TreasuryReceiptQuery,
} from "./treasury.schemas";

const OPERATION_NOT_FOUND = "OPERATION_NOT_FOUND";

interface Described {
  message: string;
  playerMessage?: string;
}

function toBlock(block: TreasuryContributeBody["block"]): TreasuryBlock {
  return { ...block, id: block.id ?? null };
}

function toRequest(
  req: Request,
  body: {
    operationId: string;
    teamId: string;
    teamName: string;
    serverId?: number | null;
  },
  context: string,
): TreasuryRequest {
  return {
    operationId: body.operationId,
    serverId: resolveServerId(req, body.serverId, context),
    teamId: body.teamId,
    teamName: body.teamName,
  };
}

function toDissolutionRequest(
  req: Request,
  body: TreasuryDissolutionBody,
): TreasuryRequest {
  return {
    ...toRequest(req, body, "Treasury dissolution"),
    ...(body.actorUuid && body.actorRank
      ? { actor: { uuid: body.actorUuid, rank: body.actorRank } }
      : {}),
  };
}

function sendOutcome<T>(
  res: Response,
  outcome: TreasuryOutcome<T>,
  describe: (data: T) => Described,
): void {
  const { result, statusCode } = outcome;

  if (!result.success) {
    throw new AppError(result.message, statusCode, true, undefined, {
      playerMessage: result.playerMessage,
      code: result.code,
    });
  }

  respondSuccess(res, { ...describe(result.data), data: result.data });
}

export class TreasuryController {
  static async getState(req: Request, res: Response): Promise<void> {
    const { query } = getValidated<{ query: TreasuryQuery }>(res);
    const serverId = resolveServerId(req, query.serverId, "Treasury read");

    const treasury = await treasuryRepo.get(serverId, query.teamId);

    respondSuccess(res, {
      message: `Treasury of team ${query.teamId} retrieved`,
      data: treasury,
    });
  }

  static async getHistory(req: Request, res: Response): Promise<void> {
    const { query } = getValidated<{ query: TreasuryHistoryQuery }>(res);
    const serverId = resolveServerId(req, query.serverId, "Treasury history");

    const rows = await treasuryRepo.getHistory(
      serverId,
      query.teamId,
      query.limit + 1,
      query.beforeId,
    );
    const entries = rows.slice(0, query.limit);
    const hasMore = rows.length > query.limit;

    respondSuccess(res, {
      message: `${entries.length} treasury history entries retrieved for team ${query.teamId}`,
      data: {
        entries: entries.map((entry) => ({
          ...entry,
          createdAt: entry.createdAt.toISOString(),
        })),
        hasMore,
        nextBeforeId: hasMore ? entries[entries.length - 1].id : null,
      },
    });
  }

  static async getReceipt(req: Request, res: Response): Promise<void> {
    const { query } = getValidated<{ query: TreasuryReceiptQuery }>(res);
    const serverId = resolveServerId(req, query.serverId, "Treasury receipt");

    const receipt = await treasuryRepo.findReceipt(
      serverId,
      query.teamId,
      query.operationId,
    );
    if (!receipt) {
      throw new AppError(
        `No treasury operation ${query.operationId} for team ${query.teamId}`,
        404,
        true,
        undefined,
        { code: OPERATION_NOT_FOUND },
      );
    }

    const { result } = receipt;

    respondSuccess(res, {
      message: `Receipt of treasury operation ${receipt.operationId} retrieved`,
      data: {
        operationId: receipt.operationId,
        kind: receipt.kind,
        succeeded: result.success,
        statusCode: receipt.statusCode,
        code: result.success ? null : (result.code ?? null),
        failureMessage: result.success ? null : result.message,
        failurePlayerMessage: result.success
          ? null
          : (result.playerMessage ?? null),
        entries: receipt.entries,
        createdAt: receipt.createdAt.toISOString(),
      },
    });
  }

  static async getAccounts(req: Request, res: Response): Promise<void> {
    const { query } = getValidated<{ query: TreasuryAccountsQuery }>(res);
    const serverId = resolveServerId(req, query.serverId, "Treasury accounts");

    const accounts = await treasuryRepo.listOpen(serverId);

    respondSuccess(res, {
      message: `${accounts.length} open treasury accounts retrieved for server ${serverId}`,
      data: accounts,
    });
  }

  static async contribute(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<{ body: TreasuryContributeBody }>(res);
    const { uuid, name } = getAuthedPlayer(req);

    const outcome = await treasuryRepo.contribute(
      {
        ...toRequest(req, body, "Treasury contribution"),
        actor: { uuid, rank: body.rank },
        block: toBlock(body.block),
      },
      body.amount,
    );

    sendOutcome(res, outcome, ({ amount, treasury }) => ({
      message: `${name} contributed ${amount} to the treasury of team ${body.teamId}`,
      playerMessage: `You contributed ${formatMoney(amount)}. Treasury: ${formatMoney(treasury.balance)}`,
    }));
  }

  static async depositCash(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<{ body: TreasuryContributeBody }>(res);
    const { uuid, name } = getAuthedPlayer(req);

    const outcome = await treasuryRepo.depositCash(
      {
        ...toRequest(req, body, "Treasury cash deposit"),
        actor: { uuid, rank: body.rank },
        block: toBlock(body.block),
      },
      body.amount,
    );

    sendOutcome(res, outcome, ({ amount, treasury }) => ({
      message: `${name} deposited ${amount} in cash to the treasury of team ${body.teamId}`,
      playerMessage: `You deposited ${formatMoney(amount)}. Treasury: ${formatMoney(treasury.balance)}`,
    }));
  }

  static async depositAutomated(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<{ body: TreasuryAutomatedDepositBody }>(res);

    const outcome = await treasuryRepo.depositCash(
      {
        ...toRequest(req, body, "Treasury automated deposit"),
        block: toBlock(body.block),
      },
      body.amount,
    );

    sendOutcome(res, outcome, ({ amount }) => ({
      message: `Automated deposit of ${amount} to the treasury of team ${body.teamId}`,
    }));
  }

  static async setOfficerSpending(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<{ body: TreasuryOfficerSpendingBody }>(res);
    const { uuid, name } = getAuthedPlayer(req);

    const outcome = await treasuryRepo.setOfficerSpending(
      {
        ...toRequest(req, body, "Treasury officer spending"),
        actor: { uuid, rank: body.rank },
        block: toBlock(body.block),
      },
      body.enabled,
    );

    sendOutcome(res, outcome, ({ treasury }) => ({
      message: `${name} set officer spending of team ${body.teamId} to ${treasury.officerSpending}`,
      playerMessage: treasury.officerSpending
        ? "Officers can now buy with Treasury money."
        : "Only you can buy with Treasury money now.",
    }));
  }

  static async beginDissolution(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<{ body: TreasuryDissolutionBody }>(res);

    const outcome = await treasuryRepo.beginDissolution(
      toDissolutionRequest(req, body),
    );

    sendOutcome(res, outcome, () => ({
      message: `Treasury of team ${body.teamId} is closing`,
    }));
  }

  static async cancelDissolution(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<{ body: TreasuryDissolutionBody }>(res);

    const outcome = await treasuryRepo.cancelDissolution(
      toDissolutionRequest(req, body),
    );

    sendOutcome(res, outcome, () => ({
      message: `Treasury of team ${body.teamId} is active again`,
    }));
  }

  static async completeDissolution(req: Request, res: Response): Promise<void> {
    const { body } = getValidated<{ body: TreasuryDissolutionBody }>(res);

    const outcome = await treasuryRepo.dissolve(
      toDissolutionRequest(req, body),
    );

    sendOutcome(res, outcome, ({ forfeited }) => ({
      message: `Treasury of team ${body.teamId} archived, ${forfeited} forfeited`,
    }));
  }
}
