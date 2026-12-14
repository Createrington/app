import { MC_UUID_REGEX } from "@/utils/zod-schemas";
import { PARTY_MEMBER_RANKS } from "@createrington/shared/party";
import { z } from "zod";
import {
  dimensionId,
  MAX_SYNC_NAME_LENGTH,
  optionalServerId,
} from "@/app/features/mod/shared/sync-schemas";

export const MAX_TREASURY_AMOUNT = 1_000_000_000_000;
const AMOUNT_PRECISION = 1_000;
export const TREASURY_HISTORY_DEFAULT_LIMIT = 10;
export const TREASURY_HISTORY_MAX_LIMIT = 20;

function isWholeThousandths(value: number): boolean {
  const thousandths = Math.round(value * AMOUNT_PRECISION);
  return thousandths >= 1 && thousandths / AMOUNT_PRECISION === value;
}

const uuid = z
  .string()
  .trim()
  .regex(MC_UUID_REGEX, "Invalid UUID")
  .transform((value) => value.toLowerCase());

const amount = z
  .number()
  .positive()
  .max(MAX_TREASURY_AMOUNT)
  .refine(isWholeThousandths, {
    message: "amount can have at most 3 decimal places",
  });

const rank = z.enum(PARTY_MEMBER_RANKS);

const block = z.object({
  id: uuid.nullish(),
  dimension: dimensionId,
  x: z.int32(),
  y: z.int32(),
  z: z.int32(),
});

const team = {
  teamId: uuid,
  teamName: z.string().trim().min(1).max(MAX_SYNC_NAME_LENGTH),
  serverId: optionalServerId,
};

const operation = { operationId: uuid, ...team };

const playerOperation = { ...operation, rank, block };

export const TreasuryQuerySchema = z.object({
  teamId: uuid,
  serverId: optionalServerId,
});

export type TreasuryQuery = z.infer<typeof TreasuryQuerySchema>;

export const TreasuryHistoryQuerySchema = TreasuryQuerySchema.extend({
  beforeId: z.coerce.number().int().positive().optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(TREASURY_HISTORY_MAX_LIMIT)
    .default(TREASURY_HISTORY_DEFAULT_LIMIT),
});

export type TreasuryHistoryQuery = z.infer<typeof TreasuryHistoryQuerySchema>;

export const TreasuryReceiptQuerySchema = TreasuryQuerySchema.extend({
  operationId: uuid,
});

export type TreasuryReceiptQuery = z.infer<typeof TreasuryReceiptQuerySchema>;

export const TreasuryAccountsQuerySchema = z.object({
  serverId: optionalServerId,
});

export type TreasuryAccountsQuery = z.infer<typeof TreasuryAccountsQuerySchema>;

export const TreasuryContributeBodySchema = z.object({
  ...playerOperation,
  amount,
});

export type TreasuryContributeBody = z.infer<
  typeof TreasuryContributeBodySchema
>;

export const TreasuryAutomatedDepositBodySchema = z.object({
  ...operation,
  block,
  amount,
});

export type TreasuryAutomatedDepositBody = z.infer<
  typeof TreasuryAutomatedDepositBodySchema
>;

export const TreasuryOfficerSpendingBodySchema = z.object({
  ...playerOperation,
  enabled: z.boolean(),
});

export type TreasuryOfficerSpendingBody = z.infer<
  typeof TreasuryOfficerSpendingBodySchema
>;

export const TreasuryDissolutionBodySchema = z
  .object({
    ...operation,
    actorUuid: uuid.nullish(),
    actorRank: rank.nullish(),
  })
  .refine(
    ({ actorUuid, actorRank }) => (actorUuid == null) === (actorRank == null),
    {
      message: "actorUuid and actorRank are sent together or not at all",
      path: ["actorRank"],
    },
  );

export type TreasuryDissolutionBody = z.infer<
  typeof TreasuryDissolutionBodySchema
>;
