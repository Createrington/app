import { randomUUID } from "node:crypto";
import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { Q, balanceRepo, treasuryRepo } from "@/db";
import {
  TREASURY_ERROR_CODES,
  type TreasuryActor,
  type TreasuryBlock,
  type TreasuryOutcome,
  type TreasuryRequest,
} from "@/db/repositories/treasury";
import { metricsService } from "@/services/metrics";
import { cleanupTestPool, getTestPool } from "@/tests/helpers/db";

const SERVER_IDENTIFIER = "treasury-repository-test";
const OWNER = "7a000000-0000-4000-8000-000000000001";
const MEMBER = "7a000000-0000-4000-8000-000000000002";
const PLAYERS = [
  { uuid: OWNER, name: "treasury_owner", discordId: "990000000000000101" },
  { uuid: MEMBER, name: "treasury_member", discordId: "990000000000000102" },
];
const BLOCK: TreasuryBlock = {
  id: "7b000000-0000-4000-8000-000000000001",
  dimension: "minecraft:overworld",
  x: 12,
  y: 64,
  z: -7,
};

let serverId: number;
let teamId: string;

const owner: TreasuryActor = { uuid: OWNER, rank: "owner" };
const member: TreasuryActor = { uuid: MEMBER, rank: "member" };

function request(overrides: Partial<TreasuryRequest> = {}): TreasuryRequest {
  return {
    operationId: randomUUID(),
    serverId,
    teamId,
    teamName: "Brass Works",
    ...overrides,
  };
}

function playerRequest(
  actor: TreasuryActor,
  overrides: Partial<TreasuryRequest> = {},
) {
  return { ...request(overrides), actor, block: BLOCK };
}

function dataOf<T>(outcome: TreasuryOutcome<T>): T {
  if (!outcome.result.success) {
    throw new Error(`Expected success, got ${outcome.result.message}`);
  }
  return outcome.result.data;
}

function codeOf<T>(outcome: TreasuryOutcome<T>): string | undefined {
  if (outcome.result.success) throw new Error("Expected a rejection");
  return outcome.result.code;
}

async function clearTreasuries(): Promise<void> {
  const pool = getTestPool();
  const scope = `treasury_id IN (SELECT id FROM server_party_treasury WHERE server_id = $1)`;
  await pool.query(
    `DELETE FROM server_party_treasury_transaction WHERE ${scope}`,
    [serverId],
  );
  await pool.query(
    `DELETE FROM server_party_treasury_operation WHERE ${scope}`,
    [serverId],
  );
  await pool.query(`DELETE FROM server_party_treasury WHERE server_id = $1`, [
    serverId,
  ]);
}

async function clearPlayers(): Promise<void> {
  await Q.player.deleteAll({
    minecraftUuid: { $in: PLAYERS.map((player) => player.uuid) },
  });
}

beforeAll(async () => {
  const existing = await Q.server.find({ identifier: SERVER_IDENTIFIER });
  serverId =
    existing?.id ??
    (
      await Q.server.createAndReturn({
        name: "Treasury repository test",
        identifier: SERVER_IDENTIFIER,
      })
    ).id;
});

beforeEach(async () => {
  await clearTreasuries();
  await clearPlayers();
  for (const player of PLAYERS) {
    await Q.player.create({
      minecraftUuid: player.uuid,
      minecraftUsername: player.name,
      discordId: player.discordId,
    });
    await balanceRepo.create(player.uuid, 300);
  }
  teamId = randomUUID();
});

afterAll(async () => {
  await clearTreasuries();
  await clearPlayers();
  await Q.server.deleteAll({ id: serverId });
  await cleanupTestPool();
});

describe("TreasuryRepository (integration)", () => {
  describe("get", () => {
    it("reads a party that never used its Treasury as an empty active account", async () => {
      expect(await treasuryRepo.get(serverId, teamId)).toEqual({
        teamId,
        balance: 0,
        officerSpending: false,
        status: "active",
        revision: 0,
      });
      expect(await treasuryRepo.getHistory(serverId, teamId, 10)).toEqual([]);
    });
  });

  describe("contribute", () => {
    it("moves money from the player to the team and writes both ledgers", async () => {
      const operation = playerRequest(member);

      const outcome = await treasuryRepo.contribute(operation, 100);

      expect(outcome.statusCode).toBe(200);
      expect(outcome.replayed).toBe(false);
      expect(dataOf(outcome)).toEqual({
        amount: 100,
        playerBalance: 200,
        treasury: {
          teamId,
          balance: 100,
          officerSpending: false,
          status: "active",
          revision: 0,
        },
      });
      expect(await balanceRepo.getAmount(MEMBER)).toBe(200);

      const [personal] = await balanceRepo.getHistory(MEMBER, 1);
      expect(personal.transactionType).toBe("treasury_contribution");
      expect(personal.amount).toBe(-100_000n);
      expect(personal.idempotencyKey).toBe(operation.operationId);
      expect(personal.description).toBe("Contribution to Brass Works");

      const history = await treasuryRepo.getHistory(serverId, teamId, 10);
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({
        operationId: operation.operationId,
        type: "contribution_bank",
        amount: 100,
        balanceBefore: 0,
        balanceAfter: 100,
        source: "block",
        actorUuid: MEMBER,
        actorName: "treasury_member",
        actorRank: "member",
      });
    });

    it("returns the stored answer for a repeated operation without moving money again", async () => {
      const operation = playerRequest(member);
      const first = await treasuryRepo.contribute(operation, 100);

      const second = await treasuryRepo.contribute(operation, 100);

      expect(second.replayed).toBe(true);
      expect(second.result).toEqual(first.result);
      expect(await balanceRepo.getAmount(MEMBER)).toBe(200);
      expect((await treasuryRepo.get(serverId, teamId)).balance).toBe(100);
      expect(await treasuryRepo.getHistory(serverId, teamId, 10)).toHaveLength(
        1,
      );
    });

    it("applies an operation once when the same request arrives twice at the same time", async () => {
      const operation = playerRequest(member);

      const outcomes = await Promise.all([
        treasuryRepo.contribute(operation, 100),
        treasuryRepo.contribute(operation, 100),
      ]);

      expect(outcomes.map((outcome) => outcome.replayed).sort()).toEqual([
        false,
        true,
      ]);
      expect(await balanceRepo.getAmount(MEMBER)).toBe(200);
      expect((await treasuryRepo.get(serverId, teamId)).balance).toBe(100);
    });

    it("rejects an operation id reused with a different request", async () => {
      const operation = playerRequest(member);
      await treasuryRepo.contribute(operation, 100);

      await expect(
        treasuryRepo.contribute(operation, 150),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: TREASURY_ERROR_CODES.operationMismatch,
      });
      expect(await balanceRepo.getAmount(MEMBER)).toBe(200);
    });

    it("rejects an operation id reused for another team and creates no account for it", async () => {
      const operation = playerRequest(member);
      await treasuryRepo.contribute(operation, 100);
      const otherTeam = randomUUID();

      await expect(
        treasuryRepo.contribute({ ...operation, teamId: otherTeam }, 100),
      ).rejects.toMatchObject({
        code: TREASURY_ERROR_CODES.operationMismatch,
      });
      expect(
        await Q.server.party.treasury.find({ serverId, teamId: otherTeam }),
      ).toBeNull();
    });

    it("still finds the stored answer when the team was renamed or the rank changed since", async () => {
      const operation = playerRequest(member);
      const first = await treasuryRepo.contribute(operation, 100);

      const second = await treasuryRepo.contribute(
        {
          ...operation,
          teamName: "Brass Foundry",
          actor: { uuid: MEMBER, rank: "officer" },
        },
        100,
      );

      expect(second.replayed).toBe(true);
      expect(second.result).toEqual(first.result);
      expect(await balanceRepo.getAmount(MEMBER)).toBe(200);
    });

    it("stores a rejection for too little money, so the same id stays rejected and a new id succeeds", async () => {
      const operation = playerRequest(member);

      const rejected = await treasuryRepo.contribute(operation, 500);

      expect(rejected.statusCode).toBe(400);
      expect(codeOf(rejected)).toBe(TREASURY_ERROR_CODES.insufficientFunds);
      expect(await balanceRepo.getAmount(MEMBER)).toBe(300);
      expect((await treasuryRepo.get(serverId, teamId)).balance).toBe(0);

      await balanceRepo.add(MEMBER, 400, "top up", "reward");
      const repeated = await treasuryRepo.contribute(operation, 500);
      expect(repeated.replayed).toBe(true);
      expect(codeOf(repeated)).toBe(TREASURY_ERROR_CODES.insufficientFunds);
      expect(await balanceRepo.getAmount(MEMBER)).toBe(700);

      const retried = await treasuryRepo.contribute(playerRequest(member), 500);
      expect(dataOf(retried).treasury.balance).toBe(500);
      expect(await balanceRepo.getAmount(MEMBER)).toBe(200);
    });

    it("keeps one unbroken balance chain when two members contribute at the same time", async () => {
      await Promise.all([
        treasuryRepo.contribute(playerRequest(member), 100),
        treasuryRepo.contribute(playerRequest(owner), 50),
      ]);

      expect((await treasuryRepo.get(serverId, teamId)).balance).toBe(150);
      const [newer, older] = await treasuryRepo.getHistory(
        serverId,
        teamId,
        10,
      );
      expect(older.balanceBefore).toBe(0);
      expect(newer.balanceBefore).toBe(older.balanceAfter);
      expect(newer.balanceAfter).toBe(150);
    });
  });

  describe("depositCash", () => {
    it("credits bills a player put in and records the player", async () => {
      const outcome = await treasuryRepo.depositCash(playerRequest(member), 40);

      expect(dataOf(outcome)).toMatchObject({
        amount: 40,
        treasury: { balance: 40 },
      });
      expect(await balanceRepo.getAmount(MEMBER)).toBe(300);
      const [entry] = await treasuryRepo.getHistory(serverId, teamId, 10);
      expect(entry).toMatchObject({
        type: "contribution_cash",
        source: "block",
        actorUuid: MEMBER,
      });
    });

    it("credits bills from a conveyor with the block as the source and no player", async () => {
      const operation = { ...request(), block: BLOCK };

      const outcome = await treasuryRepo.depositCash(operation, 12.5);

      expect(dataOf(outcome).treasury.balance).toBe(12.5);
      const [entry] = await treasuryRepo.getHistory(serverId, teamId, 10);
      expect(entry).toMatchObject({
        type: "contribution_cash",
        source: "automation",
        actorUuid: null,
        actorName: null,
        actorRank: null,
      });
      const stored = await Q.server.party.treasury.operation.get({
        id: operation.operationId,
      });
      expect(stored).toMatchObject({
        blockId: BLOCK.id,
        blockDimension: BLOCK.dimension,
        blockX: BLOCK.x,
        blockY: BLOCK.y,
        blockZ: BLOCK.z,
      });
    });

    it.each([
      [
        "another block instance",
        { ...BLOCK, id: "7b000000-0000-4000-8000-000000000002" },
      ],
      ["a block at other coordinates", { ...BLOCK, x: BLOCK.x + 1 }],
      [
        "a block in another dimension",
        { ...BLOCK, dimension: "minecraft:the_nether" },
      ],
    ])(
      "rejects an operation id reused by %s and credits nothing",
      async (_label, otherBlock) => {
        const operation = { ...request(), block: BLOCK };
        await treasuryRepo.depositCash(operation, 20);

        await expect(
          treasuryRepo.depositCash({ ...operation, block: otherBlock }, 20),
        ).rejects.toMatchObject({
          statusCode: 409,
          code: TREASURY_ERROR_CODES.operationMismatch,
        });
        expect((await treasuryRepo.get(serverId, teamId)).balance).toBe(20);
      },
    );

    it("rejects a conveyor deposit that reuses the operation id of a player's deposit", async () => {
      const operation = playerRequest(member);
      await treasuryRepo.depositCash(operation, 20);

      await expect(
        treasuryRepo.depositCash(
          { ...request({ operationId: operation.operationId }), block: BLOCK },
          20,
        ),
      ).rejects.toMatchObject({
        code: TREASURY_ERROR_CODES.operationMismatch,
      });
      expect((await treasuryRepo.get(serverId, teamId)).balance).toBe(20);
    });
  });

  describe("setOfficerSpending", () => {
    it("rejects anyone but the owner", async () => {
      const outcome = await treasuryRepo.setOfficerSpending(
        playerRequest({ uuid: MEMBER, rank: "officer" }),
        true,
      );

      expect(outcome.statusCode).toBe(403);
      expect(codeOf(outcome)).toBe(TREASURY_ERROR_CODES.ownerOnly);
      expect((await treasuryRepo.get(serverId, teamId)).officerSpending).toBe(
        false,
      );
    });

    it("lets the owner change it, writes the change to the history and moves the revision", async () => {
      const outcome = await treasuryRepo.setOfficerSpending(
        playerRequest(owner),
        true,
      );

      expect(dataOf(outcome).treasury).toMatchObject({
        officerSpending: true,
        revision: 1,
      });
      const [entry] = await treasuryRepo.getHistory(serverId, teamId, 10);
      expect(entry).toMatchObject({
        type: "permission_change",
        amount: 0,
        officerSpending: true,
        actorUuid: OWNER,
        actorRank: "owner",
      });
    });

    it("writes nothing when the value does not change", async () => {
      await treasuryRepo.setOfficerSpending(playerRequest(owner), true);

      const outcome = await treasuryRepo.setOfficerSpending(
        playerRequest(owner),
        true,
      );

      expect(dataOf(outcome).treasury.revision).toBe(1);
      expect(await treasuryRepo.getHistory(serverId, teamId, 10)).toHaveLength(
        1,
      );
    });
  });

  describe("dissolution", () => {
    it("accepts nothing new while closing and works again after a cancel", async () => {
      const closing = await treasuryRepo.beginDissolution(request());
      expect(dataOf(closing).treasury).toMatchObject({
        status: "closing",
        revision: 1,
      });

      const contribution = await treasuryRepo.contribute(
        playerRequest(member),
        100,
      );
      expect(contribution.statusCode).toBe(409);
      expect(codeOf(contribution)).toBe(TREASURY_ERROR_CODES.closing);
      expect(await balanceRepo.getAmount(MEMBER)).toBe(300);

      const cash = await treasuryRepo.depositCash(
        { ...request(), block: BLOCK },
        5,
      );
      expect(codeOf(cash)).toBe(TREASURY_ERROR_CODES.closing);

      const again = await treasuryRepo.beginDissolution(request());
      expect(codeOf(again)).toBe(TREASURY_ERROR_CODES.closing);

      const cancelled = await treasuryRepo.cancelDissolution(request());
      expect(dataOf(cancelled).treasury).toMatchObject({
        status: "active",
        revision: 2,
      });

      const retried = await treasuryRepo.contribute(playerRequest(member), 100);
      expect(dataOf(retried).treasury.balance).toBe(100);
    });

    it("rejects a cancel when no disband is pending", async () => {
      const outcome = await treasuryRepo.cancelDissolution(request());

      expect(outcome.statusCode).toBe(409);
      expect(codeOf(outcome)).toBe(TREASURY_ERROR_CODES.notClosing);
    });

    it("forfeits what is left, archives the account and rejects every later write", async () => {
      await treasuryRepo.contribute(playerRequest(member), 100);
      await treasuryRepo.beginDissolution(request());

      const dissolved = await treasuryRepo.dissolve(request({ actor: owner }));

      expect(dataOf(dissolved)).toMatchObject({
        forfeited: 100,
        treasury: { balance: 0, status: "archived" },
      });
      const [entry] = await treasuryRepo.getHistory(serverId, teamId, 10);
      expect(entry).toMatchObject({
        type: "forfeit",
        amount: -100,
        balanceAfter: 0,
        source: "system",
        actorUuid: OWNER,
      });
      expect(await balanceRepo.getAmount(MEMBER)).toBe(200);
      expect(await treasuryRepo.listOpen(serverId)).toEqual([]);

      const late = await treasuryRepo.contribute(playerRequest(member), 50);
      expect(late.statusCode).toBe(409);
      expect(codeOf(late)).toBe(TREASURY_ERROR_CODES.archived);
      expect(await balanceRepo.getAmount(MEMBER)).toBe(200);

      const lateCash = await treasuryRepo.depositCash(
        { ...request(), block: BLOCK },
        5,
      );
      expect(codeOf(lateCash)).toBe(TREASURY_ERROR_CODES.archived);

      const twice = await treasuryRepo.dissolve(request());
      expect(codeOf(twice)).toBe(TREASURY_ERROR_CODES.archived);
    });

    it("archives straight from active, also for a party that never had an account", async () => {
      const outcome = await treasuryRepo.dissolve(request());

      expect(dataOf(outcome)).toMatchObject({
        forfeited: 0,
        treasury: { status: "archived", balance: 0 },
      });
      expect(await treasuryRepo.getHistory(serverId, teamId, 10)).toEqual([]);
      const late = await treasuryRepo.contribute(playerRequest(member), 50);
      expect(codeOf(late)).toBe(TREASURY_ERROR_CODES.archived);
    });
  });

  describe("team name", () => {
    async function storedName(): Promise<string> {
      const treasury = await Q.server.party.treasury.get({ serverId, teamId });
      return treasury.name;
    }

    it("follows an operation that goes through and is not put back by a repeat of an older one", async () => {
      const original = playerRequest(member, { teamName: "Before" });
      await treasuryRepo.contribute(original, 100);
      await treasuryRepo.depositCash(
        playerRequest(member, { teamName: "After" }),
        5,
      );
      expect(await storedName()).toBe("After");

      const repeated = await treasuryRepo.contribute(original, 100);

      expect(repeated.replayed).toBe(true);
      expect(await storedName()).toBe("After");
    });

    it("is left alone by a rejected operation", async () => {
      await treasuryRepo.contribute(
        playerRequest(member, { teamName: "Before" }),
        100,
      );

      const rejected = await treasuryRepo.contribute(
        playerRequest(member, { teamName: "After" }),
        5_000,
      );

      expect(codeOf(rejected)).toBe(TREASURY_ERROR_CODES.insufficientFunds);
      expect(await storedName()).toBe("Before");
    });

    it("is kept by an archived account when a late write names the team differently", async () => {
      await treasuryRepo.dissolve(request({ teamName: "Before" }));

      const late = await treasuryRepo.depositCash(
        { ...request({ teamName: "After" }), block: BLOCK },
        5,
      );

      expect(codeOf(late)).toBe(TREASURY_ERROR_CODES.archived);
      expect(await storedName()).toBe("Before");
    });
  });

  describe("getHistory", () => {
    it("continues after an entry, so deposits posted meanwhile neither repeat nor skip one", async () => {
      const deposit = (amount: number) =>
        treasuryRepo.depositCash({ ...request(), block: BLOCK }, amount);
      for (const amount of [1, 2, 3, 4, 5]) await deposit(amount);

      const first = await treasuryRepo.getHistory(serverId, teamId, 2);
      expect(first.map((entry) => entry.amount)).toEqual([5, 4]);

      await deposit(6);
      await deposit(7);

      const second = await treasuryRepo.getHistory(
        serverId,
        teamId,
        2,
        first[1].id,
      );
      expect(second.map((entry) => entry.amount)).toEqual([3, 2]);

      const third = await treasuryRepo.getHistory(
        serverId,
        teamId,
        2,
        second[1].id,
      );
      expect(third.map((entry) => entry.amount)).toEqual([1]);
    });
  });

  describe("economy overview", () => {
    it("keeps the total in circulation when a member contributes, and counts the money once", async () => {
      const before = await metricsService.getEconomyOverview();

      await treasuryRepo.contribute(playerRequest(member), 100);

      const after = await metricsService.getEconomyOverview();
      expect(after.totalBalance).toBeCloseTo(before.totalBalance, 3);
      expect(after.treasuryBalance).toBeCloseTo(
        before.treasuryBalance + 100,
        3,
      );
      expect(after.playerCount).toBe(before.playerCount);
      expect(after.averageBalance).toBeCloseTo(
        before.averageBalance - 100 / before.playerCount,
        3,
      );
    });

    it("adds deposited bills to the total without touching any player figure", async () => {
      const before = await metricsService.getEconomyOverview();
      const [topBefore, distributionBefore] = await Promise.all([
        Q.player.balance.getTop(100),
        Q.player.balance.getDistribution(),
      ]);

      await treasuryRepo.depositCash({ ...request(), block: BLOCK }, 40);

      const after = await metricsService.getEconomyOverview();
      expect(after.totalBalance).toBeCloseTo(before.totalBalance + 40, 3);
      expect(after.treasuryBalance).toBeCloseTo(before.treasuryBalance + 40, 3);
      expect(after.averageBalance).toBeCloseTo(before.averageBalance, 3);
      expect(after.playerCount).toBe(before.playerCount);
      expect(await Q.player.balance.getTop(100)).toEqual(topBefore);
      expect(await Q.player.balance.getDistribution()).toEqual(
        distributionBefore,
      );
    });

    it("takes forfeited money out of circulation", async () => {
      const before = await metricsService.getEconomyOverview();
      await treasuryRepo.contribute(playerRequest(member), 100);

      await treasuryRepo.dissolve(request());

      const after = await metricsService.getEconomyOverview();
      expect(after.totalBalance).toBeCloseTo(before.totalBalance - 100, 3);
      expect(after.treasuryBalance).toBeCloseTo(before.treasuryBalance, 3);
    });

    it("still counts the money of an account that is closing", async () => {
      await treasuryRepo.contribute(playerRequest(member), 100);
      const before = await metricsService.getEconomyOverview();

      await treasuryRepo.beginDissolution(request());

      const after = await metricsService.getEconomyOverview();
      expect(after.totalBalance).toBeCloseTo(before.totalBalance, 3);
      expect(after.treasuryBalance).toBeCloseTo(before.treasuryBalance, 3);
    });
  });

  describe("listOpen", () => {
    it("lists active and closing accounts with their names", async () => {
      await treasuryRepo.contribute(playerRequest(member), 100);
      const closingTeam = randomUUID();
      await treasuryRepo.beginDissolution(
        request({ teamId: closingTeam, teamName: "Leaving" }),
      );

      const accounts = await treasuryRepo.listOpen(serverId);

      expect(accounts).toEqual([
        expect.objectContaining({
          teamId,
          name: "Brass Works",
          balance: 100,
          status: "active",
        }),
        expect.objectContaining({
          teamId: closingTeam,
          name: "Leaving",
          status: "closing",
        }),
      ]);
    });
  });

  describe("findReceipt", () => {
    it("returns the answer of a finished operation with the entries it wrote", async () => {
      const operation = playerRequest(member);
      await treasuryRepo.contribute(operation, 100);

      const receipt = await treasuryRepo.findReceipt(
        serverId,
        teamId,
        operation.operationId,
      );

      expect(receipt).toMatchObject({
        operationId: operation.operationId,
        kind: "contribute_bank",
        statusCode: 200,
        result: { success: true },
        entries: [
          { type: "contribution_bank", amount: 100, balanceAfter: 100 },
        ],
      });
    });

    it("returns a rejected operation with its code and no entries", async () => {
      const operation = playerRequest(member);
      await treasuryRepo.contribute(operation, 500);

      const receipt = await treasuryRepo.findReceipt(
        serverId,
        teamId,
        operation.operationId,
      );

      expect(receipt).toMatchObject({
        statusCode: 400,
        result: {
          success: false,
          code: TREASURY_ERROR_CODES.insufficientFunds,
        },
        entries: [],
      });
    });

    it("finds nothing for an unknown id or another team's operation", async () => {
      const operation = playerRequest(member);
      await treasuryRepo.contribute(operation, 100);
      const otherTeam = randomUUID();
      await treasuryRepo.depositCash(
        { ...request({ teamId: otherTeam }), block: BLOCK },
        5,
      );

      expect(
        await treasuryRepo.findReceipt(serverId, teamId, randomUUID()),
      ).toBeNull();
      expect(
        await treasuryRepo.findReceipt(
          serverId,
          otherTeam,
          operation.operationId,
        ),
      ).toBeNull();
    });
  });
});
