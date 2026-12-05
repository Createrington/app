import { describe, expect, it } from "vitest";
import {
  MessageSource,
  type CachedMessage,
} from "@createrington/shared/socket";
import { bluemapUrl } from "@/lib/minecraft";
import { formatDiscordTimestamp } from "@/lib/discord-timestamp";
import {
  groupHasHighlight,
  groupMessages,
  processDiscordTimestamps,
  resolveAuthor,
  transformWaypoints,
} from "@/features/chat/utils";

function message(overrides: Partial<CachedMessage>): CachedMessage {
  return {
    messageId: "m1",
    channelId: "c1",
    serverId: 1,
    authorId: "u1",
    authorUsername: "steve",
    authorDisplayname: "Steve",
    authorAvatarUrl: "https://cdn.discordapp.com/avatars/steve.png",
    authorTag: "steve",
    content: "hello",
    createdAt: "2026-11-28T12:00:00.000Z",
    attachments: [],
    embeds: [],
    isBot: false,
    source: MessageSource.DISCORD,
    ...overrides,
  };
}

describe("transformWaypoints", () => {
  it("turns a shared Xaero waypoint into a map link", () => {
    const text =
      "meet me at xaero-waypoint:Base:B:120:64:-300:6:false:0:Internal-overworld-waypoints please";

    expect(transformWaypoints(text)).toBe(
      `meet me at [Base (120, 64, -300)](${bluemapUrl("Internal-overworld-waypoints", 120, 64, -300)}) please`,
    );
  });

  it("fills in a position the player left relative", () => {
    const text =
      "xaero-waypoint:Cave:C:~:~:~:6:false:0:Internal-the-nether-waypoints";

    expect(transformWaypoints(text)).toBe(
      `[Cave (0, 64, 0)](${bluemapUrl("Internal-the-nether-waypoints", 0, 64, 0)})`,
    );
  });

  it("leaves ordinary text alone", () => {
    expect(transformWaypoints("no waypoints: here 1:2:3")).toBe(
      "no waypoints: here 1:2:3",
    );
  });
});

describe("processDiscordTimestamps", () => {
  const NOW = new Date("2026-11-28T12:00:00.000Z");
  const at = Math.floor(NOW.getTime() / 1000);

  it("writes every timestamp in the text the way Discord shows it", () => {
    expect(
      processDiscordTimestamps(`Event starts <t:${at}>, doors <t:${at}:t>`),
    ).toBe(
      `Event starts ${formatDiscordTimestamp(NOW)}, doors ${formatDiscordTimestamp(NOW, "t")}`,
    );
  });

  it("leaves a timestamp that is out of range as it was", () => {
    expect(processDiscordTimestamps("<t:99999999999999999:R>")).toBe(
      "<t:99999999999999999:R>",
    );
  });
});

describe("resolveAuthor", () => {
  it("names a Discord author by their server nickname, else their username", () => {
    expect(resolveAuthor(message({})).displayName).toBe("Steve");
    expect(resolveAuthor(message({ authorDisplayname: "" })).displayName).toBe(
      "steve",
    );
  });

  it("names a Minecraft message by the player who sent it", () => {
    expect(
      resolveAuthor(
        message({
          source: MessageSource.MINECRAFT,
          authorUsername: "Createrington Bridge",
          minecraftData: { playerName: "Alex" },
        }),
      ),
    ).toMatchObject({ displayName: "Alex", source: MessageSource.MINECRAFT });
  });

  it("shows a web message as coming from the player on the website", () => {
    expect(
      resolveAuthor(
        message({
          source: MessageSource.WEB,
          webData: {
            originalAuthor: {
              id: "u2",
              username: "alex",
              displayName: "Alex",
              avatarUrl: "https://cdn.discordapp.com/avatars/alex.png",
            },
          },
        }),
      ),
    ).toEqual({
      displayName: "Alex",
      avatarUrl: "https://cdn.discordapp.com/avatars/alex.png",
      source: MessageSource.WEB,
    });
  });
});

describe("groupMessages", () => {
  it("groups back-to-back messages from the same author and place", () => {
    const groups = groupMessages([
      message({ messageId: "1" }),
      message({ messageId: "2" }),
      message({
        messageId: "3",
        authorUsername: "alex",
        authorDisplayname: "Alex",
      }),
      message({ messageId: "4" }),
    ]);

    expect(groups.map((g) => [g.displayName, g.messages.length])).toEqual([
      ["Steve", 2],
      ["Alex", 1],
      ["Steve", 1],
    ]);
  });

  it("starts a new group when the same author switches between Discord and the website", () => {
    const groups = groupMessages([
      message({ messageId: "1" }),
      message({
        messageId: "2",
        source: MessageSource.WEB,
        webData: {
          originalAuthor: {
            id: "u1",
            username: "steve",
            displayName: "Steve",
            avatarUrl: "",
          },
        },
      }),
    ]);

    expect(groups.map((g) => g.source)).toEqual([
      MessageSource.DISCORD,
      MessageSource.WEB,
    ]);
  });

  it("keeps back-to-back messages from two players on the website apart", () => {
    const fromWeb = (id: string, name: string) =>
      message({
        messageId: id,
        authorUsername: "Createrington",
        isBot: true,
        source: MessageSource.WEB,
        webData: {
          originalAuthor: {
            id: "",
            username: name,
            displayName: name,
            avatarUrl: "",
          },
        },
      });

    const groups = groupMessages([
      fromWeb("1", "Alex"),
      fromWeb("2", "Steve"),
      fromWeb("3", "Steve"),
    ]);

    expect(groups.map((g) => [g.displayName, g.messages.length])).toEqual([
      ["Alex", 1],
      ["Steve", 2],
    ]);
  });

  it("treats a message without a source as a Discord message", () => {
    const [group] = groupMessages([message({ source: undefined })]);

    expect(group.source).toBe(MessageSource.DISCORD);
  });
});

describe("groupHasHighlight", () => {
  it("tells whether any message in the group is highlighted", () => {
    const [group] = groupMessages([
      message({ messageId: "1" }),
      message({ messageId: "2" }),
    ]);

    expect(groupHasHighlight(group, new Set(["2"]))).toBe(true);
    expect(groupHasHighlight(group, new Set(["9"]))).toBe(false);
  });
});
