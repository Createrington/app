export const TREASURY_STATUSES = ["active", "closing", "archived"] as const;

export type TreasuryStatus = (typeof TREASURY_STATUSES)[number];

export const TREASURY_OPERATION_KINDS = [
  "contribute_bank",
  "deposit_cash",
  "purchase",
  "set_officer_spending",
  "begin_dissolution",
  "cancel_dissolution",
  "dissolve",
] as const;

export type TreasuryOperationKind = (typeof TREASURY_OPERATION_KINDS)[number];

export const TREASURY_TRANSACTION_TYPES = [
  "contribution_bank",
  "contribution_cash",
  "purchase",
  "permission_change",
  "forfeit",
] as const;

export type TreasuryTransactionType =
  (typeof TREASURY_TRANSACTION_TYPES)[number];

export const TREASURY_SOURCES = ["block", "automation", "system"] as const;

export type TreasurySource = (typeof TREASURY_SOURCES)[number];

export const TREASURY_OPERATION_OUTCOMES = ["applied", "rejected"] as const;

export type TreasuryOperationOutcome =
  (typeof TREASURY_OPERATION_OUTCOMES)[number];
