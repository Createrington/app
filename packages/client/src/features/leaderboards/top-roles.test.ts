import { describe, expect, it } from "vitest";
import { DAY_MS } from "@/lib/time";
import { playerPoseUrl } from "@/lib/player-images";
import {
  FALLBACK_TOP_ROLE_STYLE,
  boardForRole,
  figureSrc,
  formatGap,
  formatMetric,
  formatMetricCompact,
  heldFor,
  topRoleStyle,
} from "@/features/leaderboards/top-roles";

const NOW = Date.parse("2026-11-28T12:00:00Z");

describe("boardForRole", () => {
  it("maps each top role to its board", () => {
    expect(boardForRole("the_unrivaled")).toBe("records");
    expect(boardForRole("the_sleepless")).toBe("playtime");
    expect(boardForRole("capitalist")).toBe("balance");
  });

  it("gives no board for an unknown role", () => {
    expect(boardForRole("the_mysterious")).toBeNull();
  });
});

describe("topRoleStyle", () => {
  it("styles a known role", () => {
    expect(topRoleStyle("capitalist").boardTitle).toBe("Wealth");
  });

  it("falls back to a neutral style for an unknown role", () => {
    expect(topRoleStyle("the_mysterious")).toBe(FALLBACK_TOP_ROLE_STYLE);
  });
});

describe("formatMetric", () => {
  it("shows playtime in whole hours", () => {
    expect(formatMetric("playtime", 3600 * 5 + 3599)).toBe("5 hours");
    expect(formatMetric("playtime", 3600)).toBe("1 hour");
  });

  it("shows balance as money", () => {
    expect(formatMetric("balance", 1234567)).toBe("$1,234,567");
  });

  it("counts records", () => {
    expect(formatMetric("records", 1)).toBe("1 record");
    expect(formatMetric("records", 1200)).toBe("1,200 records");
  });
});

describe("formatMetricCompact", () => {
  it("shortens a large balance", () => {
    expect(formatMetricCompact("balance", 1_290_000)).toBe("$1.29M");
  });

  it("keeps the other metrics in full", () => {
    expect(formatMetricCompact("records", 12_000)).toBe("12,000 records");
  });
});

describe("heldFor", () => {
  it("says today for a crown claimed less than a day ago", () => {
    expect(heldFor(new Date(NOW - DAY_MS + 1).toISOString(), NOW)).toBe(
      "held since today",
    );
  });

  it("counts whole days held", () => {
    expect(heldFor(new Date(NOW - DAY_MS).toISOString(), NOW)).toBe(
      "held for 1 day",
    );
    expect(heldFor(new Date(NOW - DAY_MS * 12.5).toISOString(), NOW)).toBe(
      "held for 12 days",
    );
  });
});

describe("formatGap", () => {
  it("shows a playtime gap under an hour in minutes", () => {
    expect(formatGap("playtime", 1500)).toBe("25 min");
  });

  it("never shows a playtime gap as zero minutes", () => {
    expect(formatGap("playtime", 10)).toBe("1 min");
  });

  it("shows a longer gap like the metric itself", () => {
    expect(formatGap("playtime", 7200)).toBe("2 hours");
    expect(formatGap("balance", 50)).toBe("$50");
  });
});

describe("figureSrc", () => {
  it("prefers the pre-rendered figure", () => {
    expect(
      figureSrc({ imageUrl: "https://cdn/figure.png", minecraftUuid: "abc" }),
    ).toBe("https://cdn/figure.png");
  });

  it("falls back to the idle pose of the player", () => {
    expect(figureSrc({ imageUrl: null, minecraftUuid: "abc" })).toBe(
      playerPoseUrl("abc", "idle"),
    );
  });
});
