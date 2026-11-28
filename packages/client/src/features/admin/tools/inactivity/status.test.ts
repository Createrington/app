import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  daysUntilDeadline,
  deriveWarningStatus,
  resolveStatText,
} from "@/features/admin/tools/inactivity/status";

const NOW = new Date("2026-11-28T12:00:00.000Z");

function daysAgo(days: number): string {
  return new Date(NOW.getTime() - days * 86_400_000).toISOString();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("deriveWarningStatus", () => {
  it("is active while the player is still inside the grace period", () => {
    expect(
      deriveWarningStatus(
        { warnedAt: daysAgo(3), resolvedAt: null, removedAt: null },
        14,
      ),
    ).toBe("active");
  });

  it("is expired once the grace period has passed", () => {
    expect(
      deriveWarningStatus(
        { warnedAt: daysAgo(14), resolvedAt: null, removedAt: null },
        14,
      ),
    ).toBe("expired");
  });

  it("is resolved when the player came back", () => {
    expect(
      deriveWarningStatus(
        { warnedAt: daysAgo(30), resolvedAt: daysAgo(1), removedAt: null },
        14,
      ),
    ).toBe("resolved");
  });

  it("is removed when the player was kicked, even after resolving", () => {
    expect(
      deriveWarningStatus(
        {
          warnedAt: daysAgo(30),
          resolvedAt: daysAgo(2),
          removedAt: daysAgo(1),
        },
        14,
      ),
    ).toBe("removed");
  });
});

describe("daysUntilDeadline", () => {
  it("counts the days left in the grace period, rounding up", () => {
    expect(daysUntilDeadline(daysAgo(3.5), 14)).toBe(11);
  });

  it("goes negative once the deadline has passed", () => {
    expect(daysUntilDeadline(daysAgo(20), 14)).toBe(-6);
  });
});

describe("resolveStatText", () => {
  it("keeps plain text as it is", () => {
    expect(
      resolveStatText("Overdue", { graceDays: 7, retentionDays: 30 }),
    ).toBe("Overdue");
  });

  it("fills text from the configured windows", () => {
    expect(
      resolveStatText(({ retentionDays }) => `Removed (${retentionDays}d)`, {
        graceDays: 7,
        retentionDays: 45,
      }),
    ).toBe("Removed (45d)");
  });
});
