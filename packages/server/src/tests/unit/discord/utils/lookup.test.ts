import { describe, it, expect, vi, beforeEach } from "vitest";
import { DiscordAPIError, RESTJSONErrorCodes } from "discord.js";

const { guilds, memberFetch, kick } = vi.hoisted(() => ({
  guilds: new Map<string, unknown>(),
  memberFetch: vi.fn(),
  kick: vi.fn(),
}));

vi.mock("@/config", () => ({
  default: { discord: { guild: { id: "guild-main" } } },
}));
vi.mock("@/discord/bots/main/client", () => ({
  mainBot: { guilds: { cache: guilds }, channels: { fetch: vi.fn() } },
}));

import { kickMember, lookupMember } from "@/discord/utils/lookup";

function discordError(code: number, status: number): DiscordAPIError {
  return new DiscordAPIError(
    { code, message: "error" },
    code,
    status,
    "GET",
    "https://discord.com/api/v10/guilds/guild-main/members/1",
    {},
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  guilds.clear();
  guilds.set("guild-other", { members: { fetch: vi.fn() } });
  guilds.set("guild-main", { members: { fetch: memberFetch } });
  memberFetch.mockResolvedValue({ kick });
});

describe("lookupMember", () => {
  it("looks the member up in the configured guild, not the first cached one", async () => {
    const result = await lookupMember("1");

    expect(result).toEqual({ state: "found", member: { kick } });
    expect(memberFetch).toHaveBeenCalledWith({ user: "1", force: false });
  });

  it("reports a member Discord does not know as gone", async () => {
    memberFetch.mockRejectedValue(
      discordError(RESTJSONErrorCodes.UnknownMember, 404),
    );

    expect(await lookupMember("1")).toEqual({ state: "gone" });
  });

  it("reports a Discord server error as unavailable, not as gone", async () => {
    memberFetch.mockRejectedValue(discordError(0, 500));

    expect(await lookupMember("1")).toEqual({ state: "unavailable" });
  });

  it("reports unavailable when the configured guild is not cached", async () => {
    guilds.delete("guild-main");

    expect(await lookupMember("1")).toEqual({ state: "unavailable" });
  });
});

describe("kickMember", () => {
  it("kicks a member who is present", async () => {
    expect(await kickMember("1", "banned")).toBe("kicked");
    expect(kick).toHaveBeenCalledWith("banned");
  });

  it("skips a member who already left", async () => {
    memberFetch.mockRejectedValue(
      discordError(RESTJSONErrorCodes.UnknownMember, 404),
    );

    expect(await kickMember("1", "banned")).toBe("gone");
  });

  it("fails when the member lookup hits a Discord server error", async () => {
    memberFetch.mockRejectedValue(discordError(0, 500));

    expect(await kickMember("1", "banned")).toBe("failed");
    expect(kick).not.toHaveBeenCalled();
  });

  it("fails when the kick itself is refused", async () => {
    kick.mockRejectedValue(new Error("Missing Permissions"));

    expect(await kickMember("1", "banned")).toBe("failed");
  });
});
