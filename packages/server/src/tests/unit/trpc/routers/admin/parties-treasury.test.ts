import { describe, it, expect, vi, beforeEach } from "vitest";

const { treasury, operation, transaction, player } = vi.hoisted(() => ({
  treasury: { findAll: vi.fn() },
  operation: { findAll: vi.fn(), count: vi.fn() },
  transaction: { findAll: vi.fn() },
  player: { findAll: vi.fn() },
}));

vi.mock("@/db", () => ({
  Q: {
    player,
    server: {
      party: { treasury: { ...treasury, operation, transaction } },
    },
  },
}));
vi.mock("@/services/auth/admin-status/admin-status.service", () => ({
  adminStatusService: { isAdmin: vi.fn().mockResolvedValue(true) },
}));

import { adminPartiesTreasuryRouter } from "@/trpc/routers/admin/parties/treasury";
import { adminContext } from "@/tests/helpers/trpc";

const caller = adminPartiesTreasuryRouter.createCaller(adminContext());

const STEVE = "8667ba71-b85a-4004-af54-457a9734eed7";
const CONTRIBUTION = "11111111-1111-4111-8111-111111111111";
const REJECTED = "22222222-2222-4222-8222-222222222222";
const CONVEYOR = "33333333-3333-4333-8333-333333333333";
const CREATED_AT = new Date("2026-12-14T10:00:00.000Z");

const OPERATION = {
  treasuryId: 7,
  requestHash: "hash",
  actorUuid: null,
  actorRank: null,
  blockId: null,
  blockDimension: null,
  blockX: null,
  blockY: null,
  blockZ: null,
  createdAt: CREATED_AT,
};

beforeEach(() => {
  vi.clearAllMocks();
  operation.findAll.mockResolvedValue([]);
  operation.count.mockResolvedValue(0);
  transaction.findAll.mockResolvedValue([]);
  player.findAll.mockResolvedValue([]);
});

describe("admin.parties.treasury.list", () => {
  it("returns every account of the server with its balance as a decimal", async () => {
    treasury.findAll.mockResolvedValue([
      {
        id: 7,
        serverId: 1,
        teamId: "team-brass",
        name: "Brass Works",
        balance: 350_500n,
        officerSpending: true,
        status: "active",
        revision: 2,
        createdAt: CREATED_AT,
        updatedAt: CREATED_AT,
        archivedAt: null,
      },
    ]);

    await expect(caller.list({ serverId: 1 })).resolves.toEqual([
      {
        id: 7,
        teamId: "team-brass",
        name: "Brass Works",
        balance: 350.5,
        officerSpending: true,
        status: "active",
        revision: 2,
        createdAt: CREATED_AT,
        archivedAt: null,
      },
    ]);
    expect(treasury.findAll).toHaveBeenCalledWith(
      { serverId: 1 },
      expect.anything(),
    );
  });
});

describe("admin.parties.treasury.operations.list", () => {
  it("joins each request with its actor name, its block and the ledger rows it wrote", async () => {
    operation.findAll.mockResolvedValue([
      {
        ...OPERATION,
        id: CONTRIBUTION,
        kind: "contribute_bank",
        source: "block",
        actorUuid: STEVE,
        actorRank: "owner",
        blockDimension: "minecraft:overworld",
        blockX: 10,
        blockY: 64,
        blockZ: -20,
        statusCode: 200,
        response: { success: true, data: {} },
      },
      {
        ...OPERATION,
        id: CONVEYOR,
        kind: "deposit_cash",
        source: "automation",
        statusCode: 200,
        response: { success: true, data: {} },
      },
    ]);
    operation.count.mockResolvedValue(2);
    transaction.findAll.mockResolvedValue([
      {
        id: 41,
        operationId: CONTRIBUTION,
        type: "contribution_bank",
        amount: 150_000n,
        balanceBefore: 200_000n,
        balanceAfter: 350_000n,
        purpose: null,
        metadata: {},
      },
    ]);
    player.findAll.mockResolvedValue([
      { minecraftUuid: STEVE, minecraftUsername: "Steve" },
    ]);

    const result = await caller.operations.list({ treasuryId: 7 });

    expect(result.pagination).toMatchObject({ total: 2, totalPages: 1 });
    expect(result.items[0]).toEqual({
      id: CONTRIBUTION,
      kind: "contribute_bank",
      source: "block",
      actorUuid: STEVE,
      actorName: "Steve",
      actorRank: "owner",
      block: { dimension: "minecraft:overworld", x: 10, y: 64, z: -20 },
      statusCode: 200,
      failure: null,
      entries: [
        {
          id: 41,
          type: "contribution_bank",
          amount: 150,
          balanceBefore: 200,
          balanceAfter: 350,
          purpose: null,
          officerSpending: null,
        },
      ],
      createdAt: CREATED_AT,
    });
    expect(result.items[1]).toMatchObject({
      id: CONVEYOR,
      actorName: null,
      block: null,
      entries: [],
    });
    expect(transaction.findAll).toHaveBeenCalledWith(
      { operationId: { $in: [CONTRIBUTION, CONVEYOR] } },
      expect.anything(),
    );
    expect(player.findAll).toHaveBeenCalledWith({
      minecraftUuid: { $in: [STEVE] },
    });
  });

  it("carries the reason of a rejected request", async () => {
    operation.findAll.mockResolvedValue([
      {
        ...OPERATION,
        id: REJECTED,
        kind: "contribute_bank",
        source: "block",
        actorUuid: STEVE,
        actorRank: "member",
        statusCode: 400,
        response: {
          success: false,
          message: `Player ${STEVE} cannot cover a contribution of 500`,
          playerMessage: "You don't have enough money for that.",
          code: "INSUFFICIENT_FUNDS",
        },
      },
    ]);
    operation.count.mockResolvedValue(1);

    const result = await caller.operations.list({ treasuryId: 7 });

    expect(result.items[0]).toMatchObject({
      statusCode: 400,
      actorName: null,
      failure: {
        message: `Player ${STEVE} cannot cover a contribution of 500`,
        code: "INSUFFICIENT_FUNDS",
      },
    });
  });

  it("reports the turn of officer spending a permission change recorded", async () => {
    operation.findAll.mockResolvedValue([
      {
        ...OPERATION,
        id: CONTRIBUTION,
        kind: "set_officer_spending",
        source: "block",
        actorUuid: STEVE,
        actorRank: "owner",
        statusCode: 200,
        response: { success: true, data: {} },
      },
    ]);
    operation.count.mockResolvedValue(1);
    transaction.findAll.mockResolvedValue([
      {
        id: 42,
        operationId: CONTRIBUTION,
        type: "permission_change",
        amount: 0n,
        balanceBefore: 350_000n,
        balanceAfter: 350_000n,
        purpose: null,
        metadata: { officerSpending: true },
      },
    ]);

    const result = await caller.operations.list({ treasuryId: 7 });

    expect(result.items[0].entries[0]).toMatchObject({
      type: "permission_change",
      amount: 0,
      officerSpending: true,
    });
  });

  it.each([
    ["applied", { $lt: 400 }],
    ["rejected", { $gte: 400 }],
  ] as const)(
    "counts and reads only %s requests through one filter",
    async (outcome, statusCode) => {
      await caller.operations.list({ treasuryId: 7, outcome, page: 2 });

      const filters = { treasuryId: 7, statusCode };
      expect(operation.findAll).toHaveBeenCalledWith(
        filters,
        expect.objectContaining({ limit: 20, offset: 40 }),
      );
      expect(operation.count).toHaveBeenCalledWith(filters);
    },
  );

  it("looks nothing else up for a page without requests", async () => {
    const result = await caller.operations.list({ treasuryId: 7 });

    expect(result.items).toEqual([]);
    expect(transaction.findAll).not.toHaveBeenCalled();
    expect(player.findAll).not.toHaveBeenCalled();
  });
});
