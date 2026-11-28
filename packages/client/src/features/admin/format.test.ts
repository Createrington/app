import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatFullDate,
  formatFullDateSafe,
  formatRelativeDateSafe,
  toIso,
} from "@/features/admin/format";

const NOW = new Date("2026-11-28T12:00:00.000Z");

describe("toIso", () => {
  it("passes a string through as it is", () => {
    expect(toIso("2026-01-02T03:04:05.000Z")).toBe("2026-01-02T03:04:05.000Z");
  });

  it("turns a date into an ISO string", () => {
    expect(toIso(new Date("2026-01-02T03:04:05.000Z"))).toBe(
      "2026-01-02T03:04:05.000Z",
    );
  });
});

describe("formatRelativeDateSafe", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("says how long ago a recent date was", () => {
    expect(formatRelativeDateSafe("2026-11-28T09:00:00.000Z")).toBe("3h ago");
  });

  it("accepts a date object", () => {
    expect(formatRelativeDateSafe(new Date("2026-11-28T11:30:00.000Z"))).toBe(
      "30m ago",
    );
  });

  it("falls back when there is no date", () => {
    expect(formatRelativeDateSafe(null, "never")).toBe("never");
    expect(formatRelativeDateSafe(undefined, "never")).toBe("never");
  });

  it("falls back for a date that does not parse", () => {
    expect(formatRelativeDateSafe("not a date", "unknown")).toBe("unknown");
  });

  it("falls back for the epoch placeholder a missing timestamp becomes", () => {
    expect(formatRelativeDateSafe("1970-01-01T00:00:00.000Z", "never")).toBe(
      "never",
    );
  });
});

describe("formatFullDateSafe", () => {
  it("writes the full date for a real timestamp", () => {
    const value = "2026-11-28T12:00:00.000Z";
    expect(formatFullDateSafe(value)).toBe(formatFullDate(value));
    expect(formatFullDate(value)).toMatch(/Nov 28, 2026/);
  });

  it("falls back for a missing or meaningless date", () => {
    expect(formatFullDateSafe(null, "n/a")).toBe("n/a");
    expect(formatFullDateSafe("2000-12-31T00:00:00.000Z", "n/a")).toBe("n/a");
  });
});
