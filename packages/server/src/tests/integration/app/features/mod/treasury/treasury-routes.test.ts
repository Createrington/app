import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import treasuryRoutes from "@/app/features/mod/treasury/treasury.routes";
import { errorHandler } from "@/app/middleware/error-handler";
import {
  JWT_AUDIENCE_MOD,
  __resetPlayerExistsCacheForTests,
} from "@/app/middleware/mod-jwt.middleware";
import config from "@/config";
import { Q, balanceRepo } from "@/db";
import { cleanupTestPool, getTestPool } from "@/tests/helpers/db";
import { signTestJwt } from "@/tests/helpers/jwt";

const PLAYER = "7c000000-0000-4000-8000-000000000001";
const BLOCK = { dimension: "minecraft:overworld", x: 4, y: 70, z: 9 };
const SERVER_ID = config.servers.rails.id;

let server: Server;
let baseUrl: string;
let playerToken: string;
let serverToken: string;
let teamId: string;
let createdServer = false;
const teamIds: string[] = [];

async function call(
  method: "GET" | "POST",
  path: string,
  token: string | null,
  body?: unknown,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return {
    status: response.status,
    body: (await response.json()) as Record<string, unknown>,
  };
}

function contribution(amount: number, operationId: string = randomUUID()) {
  return {
    operationId,
    serverId: SERVER_ID,
    teamId,
    teamName: "Route Works",
    rank: "member",
    block: BLOCK,
    amount,
  };
}

async function clearTreasuries(): Promise<void> {
  const pool = getTestPool();
  const scope = `treasury_id IN (SELECT id FROM server_party_treasury WHERE team_id = ANY($1::uuid[]))`;
  await pool.query(
    `DELETE FROM server_party_treasury_transaction WHERE ${scope}`,
    [teamIds],
  );
  await pool.query(
    `DELETE FROM server_party_treasury_operation WHERE ${scope}`,
    [teamIds],
  );
  await pool.query(
    `DELETE FROM server_party_treasury WHERE team_id = ANY($1::uuid[])`,
    [teamIds],
  );
}

beforeAll(async () => {
  const inserted = await getTestPool().query(
    `INSERT INTO server (id, name, identifier)
    VALUES ($1, 'Treasury route test', 'treasury-route-test')
    ON CONFLICT (id) DO NOTHING`,
    [SERVER_ID],
  );
  createdServer = inserted.rowCount === 1;

  const secret = config.app.auth.modAccessToken.secret;
  const options = { audience: JWT_AUDIENCE_MOD, expiresInSeconds: 300 };
  playerToken = await signTestJwt(
    { uuid: PLAYER, name: "route_player" },
    secret,
    options,
  );
  serverToken = await signTestJwt({}, secret, options);

  const app = express();
  app.use(express.json());
  app.use("/api/treasury", treasuryRoutes);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/treasury`;
});

beforeEach(async () => {
  __resetPlayerExistsCacheForTests();
  await Q.player.deleteAll({ minecraftUuid: PLAYER });
  await Q.player.create({
    minecraftUuid: PLAYER,
    minecraftUsername: "route_player",
    discordId: "990000000000000201",
  });
  await balanceRepo.create(PLAYER, 300);
  teamId = randomUUID();
  teamIds.push(teamId);
});

afterAll(async () => {
  await clearTreasuries();
  if (createdServer) await Q.server.deleteAll({ id: SERVER_ID });
  await Q.player.deleteAll({ minecraftUuid: PLAYER });
  await new Promise((resolve) => server.close(resolve));
  await cleanupTestPool();
});

describe("treasury routes", () => {
  it("rejects a request without a mod token and a player action without a player", async () => {
    const anonymous = await call("GET", `/?teamId=${teamId}`, null);
    expect(anonymous.status).toBe(401);

    const noPlayer = await call(
      "POST",
      "/contribute",
      serverToken,
      contribution(100),
    );
    expect(noPlayer.status).toBe(401);
    expect(await balanceRepo.getAmount(PLAYER)).toBe(300);
  });

  it("refuses a player's token on the operations only the server may send", async () => {
    const { rank: _rank, ...deposit } = contribution(25);
    const lifecycle = {
      operationId: randomUUID(),
      serverId: SERVER_ID,
      teamId,
      teamName: "Route Works",
    };

    const attempts = await Promise.all([
      call("POST", "/deposit-automated", playerToken, deposit),
      call("POST", "/dissolution/begin", playerToken, lifecycle),
      call("POST", "/dissolution/cancel", playerToken, lifecycle),
      call("POST", "/dissolution/complete", playerToken, lifecycle),
      call("GET", `/accounts?serverId=${SERVER_ID}`, playerToken),
    ]);

    expect(attempts.map((attempt) => attempt.status)).toEqual([
      403, 403, 403, 403, 403,
    ]);
    const state = await call("GET", `/?teamId=${teamId}`, playerToken);
    expect(state.body.data).toMatchObject({ balance: 0, status: "active" });
  });

  it("contributes, repeats the stored answer and serves state, history and the receipt", async () => {
    const body = contribution(100);

    const first = await call("POST", "/contribute", playerToken, body);

    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({
      success: true,
      playerMessage: "You contributed $100. Treasury: $100",
      data: {
        amount: 100,
        playerBalance: 200,
        treasury: { teamId, balance: 100, status: "active", revision: 0 },
      },
    });

    const repeated = await call("POST", "/contribute", playerToken, body);
    expect(repeated.status).toBe(200);
    expect(repeated.body).toEqual(first.body);
    expect(await balanceRepo.getAmount(PLAYER)).toBe(200);

    const state = await call(
      "GET",
      `/?teamId=${teamId}&serverId=${SERVER_ID}`,
      serverToken,
    );
    expect(state.body.data).toEqual({
      teamId,
      balance: 100,
      officerSpending: false,
      status: "active",
      revision: 0,
    });

    const history = await call(
      "GET",
      `/history?teamId=${teamId}&serverId=${SERVER_ID}`,
      serverToken,
    );
    expect(history.body.data).toMatchObject({
      hasMore: false,
      nextBeforeId: null,
      entries: [
        {
          operationId: body.operationId,
          type: "contribution_bank",
          amount: 100,
          balanceAfter: 100,
          source: "block",
          actorUuid: PLAYER,
          actorName: "route_player",
          actorRank: "member",
        },
      ],
    });

    const receipt = await call(
      "GET",
      `/operation?teamId=${teamId}&operationId=${body.operationId}&serverId=${SERVER_ID}`,
      serverToken,
    );
    expect(receipt.body.data).toMatchObject({
      operationId: body.operationId,
      kind: "contribute_bank",
      succeeded: true,
      statusCode: 200,
      code: null,
      entries: [{ type: "contribution_bank", amount: 100, balanceAfter: 100 }],
    });
  });

  it("answers a rejection with its code and player message, and an invalid amount with 400", async () => {
    const tooMuch = await call(
      "POST",
      "/contribute",
      playerToken,
      contribution(500),
    );
    expect(tooMuch.status).toBe(400);
    expect(tooMuch.body).toMatchObject({
      success: false,
      playerMessage: "You don't have enough money for that.",
      error: { code: "INSUFFICIENT_FUNDS" },
    });

    const badAmount = await call(
      "POST",
      "/contribute",
      playerToken,
      contribution(1.2345),
    );
    expect(badAmount.status).toBe(400);

    const missing = await call(
      "GET",
      `/operation?teamId=${teamId}&operationId=${randomUUID()}&serverId=${SERVER_ID}`,
      serverToken,
    );
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({
      error: { code: "OPERATION_NOT_FOUND" },
    });
  });

  it("takes conveyor deposits and the disband lifecycle with the server token", async () => {
    const { rank: _rank, ...deposit } = contribution(25);

    const automated = await call(
      "POST",
      "/deposit-automated",
      serverToken,
      deposit,
    );
    expect(automated.status).toBe(200);
    expect(automated.body.data).toMatchObject({
      amount: 25,
      treasury: { balance: 25 },
    });

    const lifecycle = () => ({
      operationId: randomUUID(),
      serverId: SERVER_ID,
      teamId,
      teamName: "Route Works",
    });

    const begun = await call(
      "POST",
      "/dissolution/begin",
      serverToken,
      lifecycle(),
    );
    expect(begun.body.data).toMatchObject({ treasury: { status: "closing" } });

    const blocked = await call(
      "POST",
      "/contribute",
      playerToken,
      contribution(10),
    );
    expect(blocked.status).toBe(409);
    expect(blocked.body).toMatchObject({ error: { code: "TREASURY_CLOSING" } });

    const accounts = await call(
      "GET",
      `/accounts?serverId=${SERVER_ID}`,
      serverToken,
    );
    expect(accounts.body.data).toContainEqual(
      expect.objectContaining({
        teamId,
        name: "Route Works",
        status: "closing",
      }),
    );

    const completed = await call("POST", "/dissolution/complete", serverToken, {
      ...lifecycle(),
      actorUuid: PLAYER,
      actorRank: "owner",
    });
    expect(completed.body.data).toMatchObject({
      forfeited: 25,
      treasury: { status: "archived", balance: 0 },
    });
  });
});
