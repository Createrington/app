import { describe, it, expect, vi, beforeEach } from "vitest";

const { repo } = vi.hoisted(() => ({
  repo: {
    contribute: vi.fn(),
    depositCash: vi.fn(),
    dissolve: vi.fn(),
    findReceipt: vi.fn(),
    getHistory: vi.fn(),
  },
}));

vi.mock("@/db", () => ({ treasuryRepo: repo }));

vi.mock("@/app/middleware/mod-jwt.middleware", () => ({
  getAuthedPlayer: (req: { modAuth: { uuid: string } }) => ({
    uuid: req.modAuth.uuid,
    name: "Steve",
  }),
}));

vi.mock("@/app/features/mod/shared/resolve-server-id", () => ({
  resolveServerId: () => 1,
}));

import { TreasuryController } from "@/app/features/mod/treasury/treasury.controller";
import { fakeReq, fakeRes } from "@/tests/helpers/http";

const TEAM = "3f2504e0-4f89-41d3-9a0c-0305e82c3401";
const OPERATION = "0f6a7b1c-5d4e-4f3a-9b2c-1d0e9f8a7b6c";
const PLAYER = "7a000000-0000-4000-8000-000000000001";
const BLOCK = { dimension: "minecraft:overworld", x: 1, y: 64, z: -3 };
const STATE = {
  teamId: TEAM,
  balance: 100,
  officerSpending: false,
  status: "active",
  revision: 0,
};

const playerReq = fakeReq({ modAuth: { uuid: PLAYER } });

function validated(part: Record<string, unknown>) {
  return fakeRes({ validated: { params: {}, query: {}, body: {}, ...part } });
}

const contribution = {
  operationId: OPERATION,
  teamId: TEAM,
  teamName: "Brass Works",
  rank: "member",
  block: BLOCK,
  amount: 100,
};

beforeEach(() => {
  for (const mock of Object.values(repo)) mock.mockReset();
});

describe("TreasuryController.contribute", () => {
  it("sends the token's player with the asserted rank, block and resolved server", async () => {
    repo.contribute.mockResolvedValue({
      statusCode: 200,
      replayed: false,
      result: {
        success: true,
        data: { amount: 100, playerBalance: 200, treasury: STATE },
      },
    });
    const res = validated({ body: contribution });

    await TreasuryController.contribute(playerReq, res);

    expect(repo.contribute).toHaveBeenCalledWith(
      {
        operationId: OPERATION,
        serverId: 1,
        teamId: TEAM,
        teamName: "Brass Works",
        actor: { uuid: PLAYER, rank: "member" },
        block: { ...BLOCK, id: null },
      },
      100,
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: `Steve contributed 100 to the treasury of team ${TEAM}`,
      playerMessage: "You contributed $100. Treasury: $100",
      data: { amount: 100, playerBalance: 200, treasury: STATE },
    });
  });

  it("answers a stored rejection with its status, code and player message", async () => {
    repo.contribute.mockResolvedValue({
      statusCode: 400,
      replayed: true,
      result: {
        success: false,
        message: "Player cannot cover a contribution of 100",
        playerMessage: "You don't have enough money for that.",
        code: "INSUFFICIENT_FUNDS",
      },
    });

    await expect(
      TreasuryController.contribute(
        playerReq,
        validated({ body: contribution }),
      ),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: "INSUFFICIENT_FUNDS",
      playerMessage: "You don't have enough money for that.",
    });
  });
});

describe("TreasuryController.depositAutomated", () => {
  it("records the block and no player", async () => {
    repo.depositCash.mockResolvedValue({
      statusCode: 200,
      replayed: false,
      result: { success: true, data: { amount: 5, treasury: STATE } },
    });
    const { rank: _rank, ...body } = contribution;

    await TreasuryController.depositAutomated(fakeReq(), validated({ body }));

    expect(repo.depositCash).toHaveBeenCalledWith(
      {
        operationId: OPERATION,
        serverId: 1,
        teamId: TEAM,
        teamName: "Brass Works",
        block: { ...BLOCK, id: null },
      },
      100,
    );
  });
});

describe("TreasuryController.completeDissolution", () => {
  it("passes the relayed player on as the actor", async () => {
    repo.dissolve.mockResolvedValue({
      statusCode: 200,
      replayed: false,
      result: { success: true, data: { forfeited: 100, treasury: STATE } },
    });

    await TreasuryController.completeDissolution(
      fakeReq(),
      validated({
        body: {
          operationId: OPERATION,
          teamId: TEAM,
          teamName: "Brass Works",
          actorUuid: PLAYER,
          actorRank: "owner",
        },
      }),
    );

    expect(repo.dissolve).toHaveBeenCalledWith({
      operationId: OPERATION,
      serverId: 1,
      teamId: TEAM,
      teamName: "Brass Works",
      actor: { uuid: PLAYER, rank: "owner" },
    });
  });
});

describe("TreasuryController.getReceipt", () => {
  const query = { teamId: TEAM, operationId: OPERATION };

  it("answers 404 with a code when no such operation committed", async () => {
    repo.findReceipt.mockResolvedValue(null);

    await expect(
      TreasuryController.getReceipt(fakeReq(), validated({ query })),
    ).rejects.toMatchObject({ statusCode: 404, code: "OPERATION_NOT_FOUND" });
  });

  it("describes a rejected operation without failing the request", async () => {
    repo.findReceipt.mockResolvedValue({
      operationId: OPERATION,
      kind: "contribute_bank",
      statusCode: 409,
      result: {
        success: false,
        message: "Treasury is closing",
        playerMessage: "This team is being disbanded.",
        code: "TREASURY_CLOSING",
      },
      entries: [],
      createdAt: new Date("2026-12-14T10:00:00.000Z"),
    });
    const res = validated({ query });

    await TreasuryController.getReceipt(fakeReq(), res);

    expect(res.json.mock.calls[0][0].data).toEqual({
      operationId: OPERATION,
      kind: "contribute_bank",
      succeeded: false,
      statusCode: 409,
      code: "TREASURY_CLOSING",
      failureMessage: "Treasury is closing",
      failurePlayerMessage: "This team is being disbanded.",
      entries: [],
      createdAt: "2026-12-14T10:00:00.000Z",
    });
  });
});

describe("TreasuryController.getHistory", () => {
  const entry = (id: number) => ({
    id,
    type: "contribution_cash",
    createdAt: new Date("2026-12-14T10:00:00.000Z"),
  });

  it("asks for one entry more than the page and hands back where to continue", async () => {
    repo.getHistory.mockResolvedValue([entry(9), entry(8), entry(7)]);
    const res = validated({ query: { teamId: TEAM, beforeId: 10, limit: 2 } });

    await TreasuryController.getHistory(fakeReq(), res);

    expect(repo.getHistory).toHaveBeenCalledWith(1, TEAM, 3, 10);
    expect(res.json.mock.calls[0][0].data).toEqual({
      hasMore: true,
      nextBeforeId: 8,
      entries: [
        { ...entry(9), createdAt: "2026-12-14T10:00:00.000Z" },
        { ...entry(8), createdAt: "2026-12-14T10:00:00.000Z" },
      ],
    });
  });

  it("reports nothing older when the last page is exactly full", async () => {
    repo.getHistory.mockResolvedValue([entry(2), entry(1)]);
    const res = validated({ query: { teamId: TEAM, limit: 2 } });

    await TreasuryController.getHistory(fakeReq(), res);

    expect(repo.getHistory).toHaveBeenCalledWith(1, TEAM, 3, undefined);
    expect(res.json.mock.calls[0][0].data).toMatchObject({
      hasMore: false,
      nextBeforeId: null,
      entries: [{ id: 2 }, { id: 1 }],
    });
  });
});
