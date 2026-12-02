import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { Q, playerStrikeRepo } from "@/db";
import { ConflictError } from "@/errors";

const PLAYER = "aaaa0000-0000-4000-8000-000000000022";

async function cleanUp(): Promise<void> {
  await Q.player.deleteAll({ minecraftUuid: PLAYER });
  await Q.admin.log.action.deleteAll({ targetPlayerUuid: PLAYER });
}

beforeEach(async () => {
  await cleanUp();
  await Q.player.create({
    minecraftUuid: PLAYER,
    minecraftUsername: "strike_race",
    discordId: "778200000000000022",
  });
});

afterAll(cleanUp);

function issue() {
  return playerStrikeRepo.issue(
    { minecraftUuid: PLAYER },
    { classification: "griefing", description: "broke a farm", severity: 2 },
    "1",
    "admin",
  );
}

const removalAudits = () =>
  Q.admin.log.action.findAll({
    targetPlayerUuid: PLAYER,
    actionType: "strike_removed",
  });

describe("playerStrikeRepo.remove", () => {
  it("removes the strike once and refuses a second removal", async () => {
    const strike = await issue();

    const removed = await playerStrikeRepo.remove(
      strike.id,
      "1",
      "admin",
      "appeal",
    );

    expect(removed).toMatchObject({ removed: true, removalReason: "appeal" });
    await expect(
      playerStrikeRepo.remove(strike.id, "2", "other", "again"),
    ).rejects.toThrow(ConflictError);
    expect(await removalAudits()).toHaveLength(1);
  });

  it("removes once when two removals race", async () => {
    const strike = await issue();

    const results = await Promise.allSettled([
      playerStrikeRepo.remove(strike.id, "1", "admin", "first"),
      playerStrikeRepo.remove(strike.id, "2", "other", "second"),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    expect(await removalAudits()).toHaveLength(1);
  });
});
