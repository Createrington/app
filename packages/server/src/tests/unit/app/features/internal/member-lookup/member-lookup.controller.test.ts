import { describe, it, expect, vi, beforeEach } from "vitest";

const { OWNER_ID, findPlayerMock } = vi.hoisted(() => ({
  OWNER_ID: "100000000000000001",
  findPlayerMock: vi.fn(),
}));

vi.mock("@/db", () => ({ Q: { player: { find: findPlayerMock } } }));
vi.mock("@/config", () => ({
  default: { app: { auth: { owner: { discordId: OWNER_ID } } } },
}));

import { InternalMemberLookupController } from "@/app/features/internal/member-lookup/member-lookup.controller";
import { MemberLookupBodySchema } from "@/app/features/internal/member-lookup/member-lookup.schemas";
import { fakeReq, fakeRes } from "@/tests/helpers/http";

const MEMBER_ID = "200000000000000002";
const PLAYER = {
  minecraftUuid: "069a79f4-44e9-4726-a5be-fca90e38aaf5",
  minecraftUsername: "Alice_MC",
};

async function lookup(discordId: string) {
  const res = fakeRes({
    validated: { body: MemberLookupBodySchema.parse({ discordId }) },
  });
  await InternalMemberLookupController.lookup(fakeReq(), res);
  return res;
}

beforeEach(() => {
  findPlayerMock.mockReset();
});

describe("InternalMemberLookupController.lookup", () => {
  it("answers with the player a Discord account is registered as", async () => {
    findPlayerMock.mockResolvedValue(PLAYER);

    const res = await lookup(MEMBER_ID);

    expect(findPlayerMock).toHaveBeenCalledWith({ discordId: MEMBER_ID });
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: {
        isMember: true,
        playerId: PLAYER.minecraftUuid,
        minecraftUsername: PLAYER.minecraftUsername,
        isOwner: false,
      },
    });
  });

  it("marks the configured owner", async () => {
    findPlayerMock.mockResolvedValue(PLAYER);

    const res = await lookup(OWNER_ID);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: expect.objectContaining({ isMember: true, isOwner: true }),
    });
  });

  it("answers not a member, without an error, for an unknown Discord account", async () => {
    findPlayerMock.mockResolvedValue(null);

    const res = await lookup(MEMBER_ID);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { isMember: false },
    });
  });
});

describe("MemberLookupBodySchema", () => {
  it.each(["", "abc", "123", "2000000000000000021234"])(
    "rejects %j as a Discord id",
    (discordId) => {
      expect(MemberLookupBodySchema.safeParse({ discordId }).success).toBe(
        false,
      );
    },
  );
});
