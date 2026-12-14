import { describe, it, expect } from "vitest";
import {
  TreasuryContributeBodySchema,
  TreasuryDissolutionBodySchema,
  TreasuryHistoryQuerySchema,
} from "@/app/features/mod/treasury/treasury.schemas";

const TEAM = "3F2504E0-4F89-41D3-9A0C-0305E82C3401";
const OPERATION = "0f6a7b1c-5d4e-4f3a-9b2c-1d0e9f8a7b6c";
const ACTOR = "7a000000-0000-4000-8000-000000000001";

const contribution = {
  operationId: OPERATION,
  teamId: TEAM,
  teamName: "Brass Works",
  rank: "member",
  block: { dimension: "minecraft:overworld", x: 1, y: 64, z: -3 },
  amount: 12.5,
};

const dissolution = {
  operationId: OPERATION,
  teamId: TEAM,
  teamName: "Brass Works",
};

describe("TreasuryContributeBodySchema", () => {
  it("accepts a contribution and lowercases the team id", () => {
    const parsed = TreasuryContributeBodySchema.parse(contribution);

    expect(parsed.teamId).toBe(TEAM.toLowerCase());
    expect(parsed.amount).toBe(12.5);
    expect(parsed.block.id).toBeUndefined();
  });

  it.each([0.001, 0.1, 0.3, 1.234, 19.99, 250, 999_999_999_999.999, 1e12])(
    "accepts %s, a whole number of thousandths",
    (amount) => {
      const parsed = TreasuryContributeBodySchema.parse({
        ...contribution,
        amount,
      });

      expect(parsed.amount).toBe(amount);
    },
  );

  it.each([
    ["four decimal places", 1.2345],
    ["a fifth decimal that would round away", 1.00001],
    ["a fourth decimal that would round away", 1.0001],
    ["an amount just under a thousandth", 0.00099],
    ["an amount that rounds to zero", 0.0004],
    ["a sum of doubles that is not the nearest double", 0.1 + 0.2],
    ["zero", 0],
    ["a negative amount", -5],
    ["an amount above the limit", 1_000_000_000_001],
    ["infinity", Number.POSITIVE_INFINITY],
    ["a string", "12.5"],
  ])("rejects %s as the amount", (_label, amount) => {
    expect(
      TreasuryContributeBodySchema.safeParse({ ...contribution, amount })
        .success,
    ).toBe(false);
  });

  it.each([
    ["an ally rank", { rank: "ally" }],
    ["a missing rank", { rank: undefined }],
    ["a missing block", { block: undefined }],
    ["an operation id that is not a UUID", { operationId: "retry-1" }],
    ["an empty team name", { teamName: "  " }],
  ])("rejects %s", (_label, overrides) => {
    expect(
      TreasuryContributeBodySchema.safeParse({ ...contribution, ...overrides })
        .success,
    ).toBe(false);
  });
});

describe("TreasuryDissolutionBodySchema", () => {
  it("accepts a request with no acting player", () => {
    expect(TreasuryDissolutionBodySchema.safeParse(dissolution).success).toBe(
      true,
    );
  });

  it("accepts an acting player sent with their rank", () => {
    expect(
      TreasuryDissolutionBodySchema.safeParse({
        ...dissolution,
        actorUuid: ACTOR,
        actorRank: "owner",
      }).success,
    ).toBe(true);
  });

  it.each([
    ["a player without a rank", { actorUuid: ACTOR }],
    ["a rank without a player", { actorRank: "owner" }],
  ])("rejects %s", (_label, overrides) => {
    expect(
      TreasuryDissolutionBodySchema.safeParse({ ...dissolution, ...overrides })
        .success,
    ).toBe(false);
  });
});

describe("TreasuryHistoryQuerySchema", () => {
  it("defaults to the newest 10 entries and reads numbers from query strings", () => {
    const newest = TreasuryHistoryQuerySchema.parse({ teamId: TEAM });
    expect(newest.limit).toBe(10);
    expect(newest.beforeId).toBeUndefined();

    expect(
      TreasuryHistoryQuerySchema.parse({
        teamId: TEAM,
        beforeId: "412",
        limit: "20",
      }),
    ).toMatchObject({ beforeId: 412, limit: 20 });
  });

  it.each([
    ["more than 20 entries per page", { limit: "21" }],
    ["a beforeId of zero", { beforeId: "0" }],
    ["a beforeId that is not a number", { beforeId: "latest" }],
  ])("rejects %s", (_label, overrides) => {
    expect(
      TreasuryHistoryQuerySchema.safeParse({ teamId: TEAM, ...overrides })
        .success,
    ).toBe(false);
  });
});
