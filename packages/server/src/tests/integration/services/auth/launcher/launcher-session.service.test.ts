import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  afterAll,
  vi,
} from "vitest";
import { Q } from "@/db";
import { launcherSessionService } from "@/services/auth/launcher/launcher-session.service";
import { isLauncherTokenDenied } from "@/services/auth/launcher/launcher-token-denylist";
import { refreshTokenService } from "@/services/auth/token/refresh-token.service";

const PLAYER_UUID = "7e57ab1e-0000-4000-8000-000000001507";
const OTHER_UUID = "7e57ab1e-0000-4000-8000-000000001508";

async function removePlayers(): Promise<void> {
  await Q.player.deleteAll({
    minecraftUuid: { $in: [PLAYER_UUID, OTHER_UUID] },
  });
}

async function findSession(rawToken: string) {
  return await Q.auth.launcher.session.find({
    tokenHash: refreshTokenService.hash(rawToken),
  });
}

async function signIn(params: {
  minecraftUuid: string;
  ip?: string;
  userAgent?: string;
}): Promise<string> {
  return (await launcherSessionService.createSession(params)).refreshToken;
}

function accessTokenOf(
  minecraftUuid: string,
  familyId: string,
  issuedAt: number,
) {
  return {
    minecraftUuid,
    minecraftUsername: "launcher_test",
    familyId,
    issuedAt,
  };
}

function nowInSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

function passRotationGraceWindow(): void {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.now() + 61_000);
}

async function rotate(rawToken: string): Promise<string | null> {
  const session = await launcherSessionService.resolveActiveSession(rawToken);
  if (!session) return null;
  return await launcherSessionService.rotateSession(session);
}

describe("LauncherSessionService", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    vi.spyOn(refreshTokenService, "getExpiresAt").mockImplementation(
      () => new Date(Date.now() + 30 * 86_400_000),
    );
    await removePlayers();
    await Q.player.create({
      minecraftUuid: PLAYER_UUID,
      minecraftUsername: "launcher_test_1507",
      discordId: "915070000000000001",
    });
    await Q.player.create({
      minecraftUuid: OTHER_UUID,
      minecraftUsername: "launcher_test_1508",
      discordId: "915070000000000002",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await removePlayers();
  });

  it("stores only the hash of the refresh token", async () => {
    const rawToken = await signIn({
      minecraftUuid: PLAYER_UUID,
      ip: "203.0.113.7",
      userAgent: "createrington-launcher/0.1.2",
    });

    const session = await findSession(rawToken);

    expect(rawToken).toMatch(/^[0-9a-f]{80}$/);
    expect(session?.playerMinecraftUuid).toBe(PLAYER_UUID);
    expect(session?.tokenHash).not.toBe(rawToken);
    expect(session?.userAgent).toBe("createrington-launcher/0.1.2");
    expect(session?.revokedAt).toBeNull();
  });

  it("rotates into a new token in the same family and revokes the old one", async () => {
    const first = await signIn({
      minecraftUuid: PLAYER_UUID,
    });

    const rotated = await rotate(first);

    expect(rotated).toMatch(/^[0-9a-f]{80}$/);
    expect(rotated).not.toBe(first);

    const oldSession = await findSession(first);
    const newSession = await findSession(rotated!);
    expect(oldSession?.revokedAt).not.toBeNull();
    expect(newSession?.revokedAt).toBeNull();
    expect(newSession?.familyId).toBe(oldSession?.familyId);
  });

  it("treats a refresh token replayed after the grace window as theft and revokes the whole family", async () => {
    const first = await signIn({
      minecraftUuid: PLAYER_UUID,
    });
    const rotated = await rotate(first);
    passRotationGraceWindow();

    const replay = await rotate(first);

    expect(replay).toBeNull();
    expect((await findSession(rotated!))?.revokedAt).not.toBeNull();
    expect(await rotate(rotated!)).toBeNull();
  });

  it("keeps the presented token usable when issuing the successor fails", async () => {
    const first = await signIn({
      minecraftUuid: PLAYER_UUID,
    });
    const session = await launcherSessionService.resolveActiveSession(first);
    vi.spyOn(refreshTokenService, "getExpiresAt").mockImplementationOnce(() => {
      throw new Error("insert failed");
    });

    await expect(
      launcherSessionService.rotateSession(session!),
    ).rejects.toThrow("insert failed");

    expect((await findSession(first))?.revokedAt).toBeNull();
    expect(await rotate(first)).toMatch(/^[0-9a-f]{80}$/);
  });

  it("keeps the presented token usable when it was resolved but never rotated", async () => {
    const first = await signIn({
      minecraftUuid: PLAYER_UUID,
    });

    await launcherSessionService.resolveActiveSession(first);

    expect(await rotate(first)).toMatch(/^[0-9a-f]{80}$/);
  });

  it("hands a retried refresh the same successor within the grace window", async () => {
    const first = await signIn({
      minecraftUuid: PLAYER_UUID,
    });
    const rotated = await rotate(first);

    const retried = await rotate(first);

    expect(retried).toBe(rotated);
    expect((await findSession(rotated!))?.revokedAt).toBeNull();
    expect(await rotate(rotated!)).toMatch(/^[0-9a-f]{80}$/);
  });

  it("hands two concurrent refreshes of the same token one successor", async () => {
    const first = await signIn({
      minecraftUuid: PLAYER_UUID,
    });

    const [a, b] = await Promise.all([rotate(first), rotate(first)]);

    expect(a).toMatch(/^[0-9a-f]{80}$/);
    expect(b).toBe(a);
    expect(await launcherSessionService.listActive(PLAYER_UUID)).toHaveLength(
      1,
    );
  });

  it("follows the chain to the newest token when the successor was rotated too", async () => {
    const first = await signIn({
      minecraftUuid: PLAYER_UUID,
    });
    const second = await rotate(first);
    const third = await rotate(second!);

    expect(await rotate(first)).toBe(third);
  });

  it("refuses a retried refresh after the player signed out", async () => {
    const first = await signIn({
      minecraftUuid: PLAYER_UUID,
    });
    const rotated = await rotate(first);
    await launcherSessionService.revokeByToken(rotated!);

    expect(await rotate(first)).toBeNull();
  });

  it("refuses a retried refresh after every session of the player was revoked", async () => {
    const first = await signIn({
      minecraftUuid: PLAYER_UUID,
    });
    await rotate(first);
    await launcherSessionService.revokeAllForPlayer(PLAYER_UUID);

    expect(await rotate(first)).toBeNull();
  });

  it("rejects an unknown refresh token", async () => {
    expect(await rotate("f".repeat(80))).toBeNull();
  });

  it("rejects an expired refresh token", async () => {
    const rawToken = await signIn({
      minecraftUuid: PLAYER_UUID,
    });
    await Q.auth.launcher.session.update(
      { tokenHash: refreshTokenService.hash(rawToken) },
      { expiresAt: new Date(Date.now() - 1000) },
    );

    expect(await rotate(rawToken)).toBeNull();
  });

  it("revokes a single session on sign-out and leaves the others alone", async () => {
    const first = await signIn({
      minecraftUuid: PLAYER_UUID,
    });
    const second = await signIn({
      minecraftUuid: PLAYER_UUID,
    });

    await launcherSessionService.revokeByToken(first);

    expect(await rotate(first)).toBeNull();
    expect(await rotate(second)).not.toBeNull();
  });

  it("signs out the whole family when an already rotated token is presented", async () => {
    const first = await signIn({ minecraftUuid: PLAYER_UUID });
    const current = await rotate(first);
    const other = await signIn({ minecraftUuid: PLAYER_UUID });

    await launcherSessionService.revokeByToken(first);

    expect(
      (await launcherSessionService.listActive(PLAYER_UUID)).map(
        (s) => s.tokenHash,
      ),
    ).toEqual([refreshTokenService.hash(other)]);
    expect((await findSession(current!))?.revokedAt).not.toBeNull();
  });

  it("lists active sessions per player", async () => {
    const kept = await signIn({
      minecraftUuid: PLAYER_UUID,
    });
    const revoked = await signIn({
      minecraftUuid: PLAYER_UUID,
    });
    await signIn({ minecraftUuid: OTHER_UUID });
    await launcherSessionService.revokeByToken(revoked);

    const sessions = await launcherSessionService.listActive(PLAYER_UUID);

    expect(sessions.map((s) => s.tokenHash)).toEqual([
      refreshTokenService.hash(kept),
    ]);
  });

  it("revokes every session of one player without touching another player", async () => {
    const mine = await signIn({
      minecraftUuid: PLAYER_UUID,
    });
    await signIn({ minecraftUuid: OTHER_UUID });

    await launcherSessionService.revokeAllForPlayer(PLAYER_UUID);

    expect(await rotate(mine)).toBeNull();
    expect(await launcherSessionService.listActive(PLAYER_UUID)).toEqual([]);
    expect(await launcherSessionService.listActive(OTHER_UUID)).toHaveLength(1);
  });

  it("returns the family id of the new session", async () => {
    const issued = await launcherSessionService.createSession({
      minecraftUuid: PLAYER_UUID,
    });

    const session = await findSession(issued.refreshToken);

    expect(session?.familyId).toBe(issued.familyId);
  });

  it("denies the access tokens of the family on sign-out and no others", async () => {
    const signedOut = await launcherSessionService.createSession({
      minecraftUuid: OTHER_UUID,
    });
    const kept = await launcherSessionService.createSession({
      minecraftUuid: OTHER_UUID,
    });
    const issuedAt = nowInSeconds();

    await launcherSessionService.revokeByToken(signedOut.refreshToken);

    expect(
      await isLauncherTokenDenied(
        accessTokenOf(OTHER_UUID, signedOut.familyId, issuedAt),
      ),
    ).toBe(true);
    expect(
      await isLauncherTokenDenied(
        accessTokenOf(OTHER_UUID, kept.familyId, issuedAt),
      ),
    ).toBe(false);
  });

  it("denies every access token of the player when all their sessions are revoked", async () => {
    const mine = await launcherSessionService.createSession({
      minecraftUuid: PLAYER_UUID,
    });
    const theirs = await launcherSessionService.createSession({
      minecraftUuid: OTHER_UUID,
    });
    const issuedAt = nowInSeconds();

    await launcherSessionService.revokeAllForPlayer(PLAYER_UUID);

    expect(
      await isLauncherTokenDenied(
        accessTokenOf(PLAYER_UUID, mine.familyId, issuedAt),
      ),
    ).toBe(true);
    expect(
      await isLauncherTokenDenied(
        accessTokenOf(OTHER_UUID, theirs.familyId, issuedAt),
      ),
    ).toBe(false);
  });

  it("denies the access tokens of a family whose refresh token was replayed", async () => {
    const issued = await launcherSessionService.createSession({
      minecraftUuid: OTHER_UUID,
    });
    await rotate(issued.refreshToken);
    passRotationGraceWindow();
    const issuedAt = nowInSeconds();

    await rotate(issued.refreshToken);

    expect(
      await isLauncherTokenDenied(
        accessTokenOf(OTHER_UUID, issued.familyId, issuedAt),
      ),
    ).toBe(true);
  });

  it("drops the sessions when the player row is removed", async () => {
    const rawToken = await signIn({
      minecraftUuid: PLAYER_UUID,
    });

    await Q.player.delete({ minecraftUuid: PLAYER_UUID });

    expect(await findSession(rawToken)).toBeNull();
  });
});
