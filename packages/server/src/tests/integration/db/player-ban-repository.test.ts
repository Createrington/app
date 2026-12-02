import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { Q, playerBanRepo } from "@/db";
import { NotFoundError } from "@/db/utils";
import { ConflictError } from "@/errors";

const PLAYER = "aaaa0000-0000-4000-8000-000000000021";
const DAY = 24 * 60 * 60 * 1000;

async function cleanUp(): Promise<void> {
  await Q.player.deleteAll({ minecraftUuid: PLAYER });
  await Q.admin.log.action.deleteAll({ targetPlayerUuid: PLAYER });
}

beforeEach(async () => {
  await cleanUp();
  await Q.player.create({
    minecraftUuid: PLAYER,
    minecraftUsername: "ban_race",
    discordId: "778200000000000021",
  });
});

afterAll(cleanUp);

function issueTemporary() {
  return playerBanRepo.issueTemporary(
    { minecraftUuid: PLAYER },
    { reason: "griefing", expiresAt: new Date(Date.now() + DAY) },
    "1",
    "admin",
  );
}

describe("playerBanRepo.issueTemporary", () => {
  it("leaves one active ban when two are issued at the same moment", async () => {
    const results = await Promise.allSettled([
      issueTemporary(),
      issueTemporary(),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    expect(await Q.player.ban.count({ playerMinecraftUuid: PLAYER })).toBe(1);
  });

  it("rejects a second ban while the first is active", async () => {
    await issueTemporary();

    await expect(issueTemporary()).rejects.toThrow(/already banned/);
  });
});

describe("playerBanRepo.createPermanent", () => {
  it("refuses while a temporary ban is active", async () => {
    await issueTemporary();

    await expect(
      playerBanRepo.createPermanent(
        {
          minecraftUuid: PLAYER,
          discordId: "778200000000000021",
          minecraftUsername: "ban_race",
        },
        { reason: "repeat offender" },
        "1",
        "admin",
      ),
    ).rejects.toThrow(/already banned/);
    expect(await Q.player.find({ minecraftUuid: PLAYER })).not.toBeNull();
  });
});

describe("playerBanRepo.unban", () => {
  const unbanAudits = () =>
    Q.admin.log.action.findAll({
      targetPlayerUuid: PLAYER,
      actionType: "unban_player",
    });

  it("lifts the ban, writes one audit row with the extra metadata, and refuses a second lift", async () => {
    const ban = await issueTemporary();

    const lifted = await playerBanRepo.unban(ban.id, "1", "admin", "appeal", {
      metadata: { automatic: true },
    });

    expect(lifted).toMatchObject({
      unbanned: true,
      unbannedByDiscordId: "1",
      unbanReason: "appeal",
    });
    const audits = await unbanAudits();
    expect(audits).toHaveLength(1);
    expect(audits[0].metadata).toMatchObject({
      banId: ban.id,
      automatic: true,
    });

    await expect(
      playerBanRepo.unban(ban.id, "2", "other", "again"),
    ).rejects.toThrow(ConflictError);
    expect(await unbanAudits()).toHaveLength(1);
  });

  it("lifts once when two lifts race", async () => {
    const ban = await issueTemporary();

    const results = await Promise.allSettled([
      playerBanRepo.unban(ban.id, "1", "admin", "first"),
      playerBanRepo.unban(ban.id, "2", "other", "second"),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    expect(await unbanAudits()).toHaveLength(1);
  });

  it("answers not found for an unknown ban", async () => {
    await expect(
      playerBanRepo.unban(999_999_999, "1", "admin", "appeal"),
    ).rejects.toThrow(NotFoundError);
  });
});
