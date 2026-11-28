import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  camelCaseToTitle,
  formatBytes,
  formatMessageTime,
  formatNumber,
  formatRelativeDate,
  formatRelativeDay,
  plural,
  pluralize,
} from "@/lib/format";

const NOW = new Date(2026, 10, 28, 12, 0, 0);
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function ago(ms: number): Date {
  return new Date(NOW.getTime() - ms);
}

describe("plural", () => {
  it("uses the singular for exactly one", () => {
    expect(plural(1, "mod")).toBe("mod");
  });

  it("adds an s for zero and for more than one", () => {
    expect(plural(0, "mod")).toBe("mods");
    expect(plural(2, "mod")).toBe("mods");
  });

  it("uses the given plural for irregular nouns", () => {
    expect(plural(1, "party", "parties")).toBe("party");
    expect(plural(3, "party", "parties")).toBe("parties");
  });
});

describe("pluralize", () => {
  it("prefixes the count", () => {
    expect(pluralize(1, "chunk")).toBe("1 chunk");
    expect(pluralize(4, "entry", "entries")).toBe("4 entries");
  });

  it("groups thousands in the count", () => {
    expect(pluralize(12500, "vote")).toBe("12,500 votes");
  });
});

describe("formatNumber", () => {
  it("groups thousands with commas", () => {
    expect(formatNumber(1234567)).toBe("1,234,567");
  });
});

describe("formatBytes", () => {
  it("keeps whole bytes below a kilobyte", () => {
    expect(formatBytes(512)).toBe("512 B");
  });

  it("steps up through the units with one decimal", () => {
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatBytes(3.25 * 1024 ** 3)).toBe("3.3 GB");
  });

  it("stops at gigabytes for anything larger", () => {
    expect(formatBytes(2048 * 1024 ** 3)).toBe("2048.0 GB");
  });
});

describe("camelCaseToTitle", () => {
  it("splits camel case into capitalised words", () => {
    expect(camelCaseToTitle("playerCount")).toBe("Player Count");
    expect(camelCaseToTitle("name")).toBe("Name");
  });
});

describe("relative times", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["just now", 30 * 1000],
    ["5m ago", 5 * MINUTE_MS],
    ["3h ago", 3 * HOUR_MS],
    ["2d ago", 2 * DAY_MS],
  ])("formatRelativeDate says %s", (label, ms) => {
    expect(formatRelativeDate(ago(ms))).toBe(label);
  });

  it("formatRelativeDate reads ISO strings and falls back to a date after a week", () => {
    const old = ago(10 * DAY_MS);

    expect(formatRelativeDate(old.toISOString())).toBe(
      old.toLocaleDateString(),
    );
  });

  it.each([
    ["today", "2026-11-28"],
    ["today", "2026-11-30"],
    ["yesterday", "2026-11-27"],
    ["3d ago", "2026-11-25"],
    ["2w ago", "2026-11-14"],
    ["3mo ago", "2026-08-30"],
    ["2y ago", "2024-11-20"],
  ])("formatRelativeDay says %s for %s", (label, day) => {
    expect(formatRelativeDay(day)).toBe(label);
  });

  it("formatMessageTime is empty without a value", () => {
    expect(formatMessageTime(undefined)).toBe("");
  });

  it.each([
    ["just now", 10 * 1000],
    ["12m ago", 12 * MINUTE_MS],
    ["5h ago", 5 * HOUR_MS],
    ["yesterday", DAY_MS + HOUR_MS],
  ])("formatMessageTime says %s", (label, ms) => {
    expect(formatMessageTime(ago(ms))).toBe(label);
  });

  it("formatMessageTime names the weekday within the week", () => {
    expect(formatMessageTime(new Date(2026, 10, 24, 12))).toBe("Tue");
  });

  it("formatMessageTime shows the day and month this year, and the year before that", () => {
    expect(formatMessageTime(new Date(2026, 9, 3, 12).toISOString())).toBe(
      "Oct 3",
    );
    expect(formatMessageTime(new Date(2025, 9, 3, 12))).toBe("Oct 3, 2025");
  });
});
