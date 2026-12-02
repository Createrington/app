import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { rcon, send } = vi.hoisted(() => ({
  rcon: { pardonAll: vi.fn(), banAll: vi.fn() },
  send: vi.fn(),
}));

vi.mock("@/utils/rcon", () => ({
  minecraftRcon: rcon,
  WhitelistAction: { ADD: "add", REMOVE: "remove" },
}));
vi.mock("@/discord/constants", () => ({
  Discord: {
    Channels: { administration: { NOTIFICATIONS: "1" } },
    Messages: { send },
  },
}));
vi.mock("@/discord/embeds", () => {
  const embed = () => ({ build: () => [] });
  return {
    EmbedPresets: {
      bans: {
        temporary: embed,
        permanent: embed,
        unbanned: embed,
        autoUnbanned: embed,
      },
    },
  };
});

import { Q } from "@/db";
import { PlayerBanService } from "@/services/player/ban";

const PLAYERS = [
  {
    minecraftUuid: "aaaa0000-0000-4000-8000-000000000031",
    minecraftUsername: "sweep_first",
    discordId: "778200000000000031",
  },
  {
    minecraftUuid: "aaaa0000-0000-4000-8000-000000000032",
    minecraftUsername: "sweep_second",
    discordId: "778200000000000032",
  },
];
const UUIDS = PLAYERS.map((player) => player.minecraftUuid);
const HOUR = 60 * 60 * 1000;

async function cleanUp(): Promise<void> {
  await Q.player.deleteAll({ minecraftUuid: { $in: UUIDS } });
  await Q.admin.log.action.deleteAll({ targetPlayerUuid: { $in: UUIDS } });
}

async function seedExpiredBan(minecraftUuid: string) {
  return Q.player.ban.createAndReturn({
    playerMinecraftUuid: minecraftUuid,
    banType: "temporary",
    reason: "griefing",
    bannedByDiscordId: "1",
    bannedByUsername: "admin",
    bannedAt: new Date(Date.now() - 2 * HOUR),
    expiresAt: new Date(Date.now() - HOUR),
  });
}

async function sweep(): Promise<void> {
  const service = new PlayerBanService();
  await service.initialize();
  service.shutdown();
}

beforeEach(async () => {
  vi.clearAllMocks();
  rcon.pardonAll.mockResolvedValue(undefined);
  rcon.banAll.mockResolvedValue(undefined);
  send.mockResolvedValue({ id: "message-1" });
  await cleanUp();
  for (const player of PLAYERS) await Q.player.create(player);
});

beforeAll(() => {
  const getExpiredBans = Q.player.ban.getExpiredBans.bind(Q.player.ban);
  vi.spyOn(Q.player.ban, "getExpiredBans").mockImplementation(async () =>
    (await getExpiredBans()).filter((ban) =>
      UUIDS.includes(ban.playerMinecraftUuid),
    ),
  );
});

afterAll(async () => {
  vi.restoreAllMocks();
  await cleanUp();
});

describe("PlayerBanService expired-ban sweep", () => {
  it("lifts an expired ban, pardons in game and writes an automatic audit row", async () => {
    const ban = await seedExpiredBan(UUIDS[0]);

    await sweep();

    expect((await Q.player.ban.get({ id: ban.id })).unbanned).toBe(true);
    expect(rcon.pardonAll).toHaveBeenCalledWith("sweep_first");
    const audits = await Q.admin.log.action.findAll({
      targetPlayerUuid: UUIDS[0],
      actionType: "unban_player",
    });
    expect(audits).toHaveLength(1);
    expect(audits[0].metadata).toMatchObject({
      banId: ban.id,
      automatic: true,
    });
    expect(send).toHaveBeenCalledOnce();
  });

  it("keeps a ban whose pardon fails for the next sweep and still lifts the rest", async () => {
    const failing = await seedExpiredBan(UUIDS[0]);
    const lifted = await seedExpiredBan(UUIDS[1]);
    rcon.pardonAll.mockImplementation(async (name: string) => {
      if (name === "sweep_first") throw new Error("server unreachable");
    });

    await sweep();

    expect((await Q.player.ban.get({ id: failing.id })).unbanned).toBe(false);
    expect(
      await Q.admin.log.action.count({
        targetPlayerUuid: UUIDS[0],
        actionType: "unban_player",
      }),
    ).toBe(0);
    expect((await Q.player.ban.get({ id: lifted.id })).unbanned).toBe(true);

    rcon.pardonAll.mockResolvedValue(undefined);
    await sweep();

    expect((await Q.player.ban.get({ id: failing.id })).unbanned).toBe(true);
  });

  it("lifts an expired ban without pardoning in game while a newer ban is active", async () => {
    const expired = await seedExpiredBan(UUIDS[0]);
    await Q.player.ban.create({
      playerMinecraftUuid: UUIDS[0],
      banType: "temporary",
      reason: "griefing again",
      bannedByDiscordId: "1",
      bannedByUsername: "admin",
      expiresAt: new Date(Date.now() + HOUR),
    });

    await sweep();

    expect((await Q.player.ban.get({ id: expired.id })).unbanned).toBe(true);
    expect(rcon.pardonAll).not.toHaveBeenCalled();
    expect((await Q.player.ban.findCurrentBan(UUIDS[0]))?.reason).toBe(
      "griefing again",
    );
  });
});
