import { describe, expect, it } from "vitest";
import { KNOWN_POSES } from "createrington-skin-api";
import { DAY_MS } from "@/lib/time";
import {
  HEADLINE_METRICS,
  compareHref,
  stagePoses,
  type ComparedPlayer,
} from "@/features/leaderboards/compare/head-to-head";

const NOW = Date.parse("2026-11-28T12:00:00Z");

const PLAYER: ComparedPlayer = {
  minecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  minecraftUsername: "Steve",
  playtimeSeconds: 3600 * 1234 + 1800,
  balance: 98765,
  records: 1500,
  sessions: 321,
  streak: 1,
  memberSince: new Date(NOW - DAY_MS * 40).toISOString(),
  ranks: { playtime: 1, balance: 2, records: null },
};

function metric(label: string) {
  const found = HEADLINE_METRICS.find((entry) => entry.label === label);
  if (!found) throw new Error(`No metric ${label}`);
  return found;
}

describe("stagePoses", () => {
  it("gives the same poses for the same players on the same day", () => {
    expect(stagePoses(["a", "b"], "2026-11-28:0")).toEqual(
      stagePoses(["a", "b"], "2026-11-28:0"),
    );
  });

  it("never gives both players the same pose", () => {
    for (let roll = 0; roll < 200; roll++) {
      const [first, second] = stagePoses(["a", "b"], `2026-11-28:${roll}`);
      expect(first).not.toBe(second);
    }
  });

  it("keeps the shipped and toasty poses off the stage", () => {
    const seen = new Set<string>();
    for (let roll = 0; roll < 400; roll++) {
      for (const pose of stagePoses(["a", "b"], `seed:${roll}`)) {
        seen.add(pose);
      }
    }

    expect(seen.has("shipped")).toBe(false);
    expect(seen.has("toasty")).toBe(false);
    expect([...seen].every((pose) => KNOWN_POSES.includes(pose as never))).toBe(
      true,
    );
  });

  it("rerolls into different poses as the seed changes", () => {
    const rolls = new Set(
      Array.from({ length: 20 }, (_, roll) =>
        stagePoses(["a", "b"], `day:${roll}`).join("+"),
      ),
    );

    expect(rolls.size).toBeGreaterThan(1);
  });
});

describe("compareHref", () => {
  it("links to the compare page with one player", () => {
    expect(compareHref("Steve")).toBe("/leaderboards/compare?a=Steve");
  });

  it("links to the compare page with both players", () => {
    expect(compareHref("Steve", "Alex")).toBe(
      "/leaderboards/compare?a=Steve&b=Alex",
    );
  });

  it("leaves the second player out when there is none", () => {
    expect(compareHref("Steve", null)).toBe("/leaderboards/compare?a=Steve");
  });

  it("encodes names safely", () => {
    expect(compareHref("a&b")).toBe("/leaderboards/compare?a=a%26b");
  });
});

describe("HEADLINE_METRICS", () => {
  it("shows playtime in whole hours", () => {
    expect(metric("Playtime").display(PLAYER, NOW)).toBe("1,234h");
    expect(metric("Playtime").value(PLAYER, NOW)).toBe(PLAYER.playtimeSeconds);
  });

  it("shows the balance as money", () => {
    expect(metric("Balance").display(PLAYER, NOW)).toBe("$98,765");
  });

  it("counts records, sessions and streak days", () => {
    expect(metric("Records held").display(PLAYER, NOW)).toBe("1,500");
    expect(metric("Sessions").display(PLAYER, NOW)).toBe("321");
    expect(metric("Current streak").display(PLAYER, NOW)).toBe("1 day");
  });

  it("ranks the longer membership higher", () => {
    const member = metric("Member since");
    const newer = {
      ...PLAYER,
      memberSince: new Date(NOW - DAY_MS * 2).toISOString(),
    };

    expect(member.value(PLAYER, NOW)).toBe(40);
    expect(member.value(newer, NOW)).toBe(2);
  });

  it("never counts a join date in the future as negative days", () => {
    const future = {
      ...PLAYER,
      memberSince: new Date(NOW + DAY_MS).toISOString(),
    };

    expect(metric("Member since").value(future, NOW)).toBe(0);
  });

  it("shows the join month and year", () => {
    expect(
      metric("Member since").display(
        { ...PLAYER, memberSince: "2025-03-15T12:00:00.000Z" },
        NOW,
      ),
    ).toBe("Mar 2025");
  });
});
