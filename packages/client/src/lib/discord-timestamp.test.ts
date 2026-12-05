import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatDiscordTimestamp } from "@/lib/discord-timestamp";

const NOW = new Date("2026-11-28T12:00:00.000Z");
const time = NOW.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const longDate = NOW.toLocaleDateString([], {
  year: "numeric",
  month: "long",
  day: "numeric",
});

describe("formatDiscordTimestamp", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("writes the short time", () => {
    expect(formatDiscordTimestamp(NOW, "t")).toBe(time);
  });

  it("writes the long time with seconds", () => {
    expect(formatDiscordTimestamp(NOW, "T")).toBe(
      NOW.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
      }),
    );
  });

  it("writes the short date", () => {
    expect(formatDiscordTimestamp(NOW, "d")).toBe(NOW.toLocaleDateString());
  });

  it("writes the long date", () => {
    expect(formatDiscordTimestamp(NOW, "D")).toBe(longDate);
  });

  it("writes the date and the time for the short date/time style", () => {
    expect(formatDiscordTimestamp(NOW, "f")).toBe(`${longDate} ${time}`);
  });

  it("uses the short date/time style when none is given", () => {
    expect(formatDiscordTimestamp(NOW)).toBe(`${longDate} ${time}`);
  });

  it("writes the weekday, the date and the time for the long date/time style", () => {
    expect(formatDiscordTimestamp(NOW, "F")).toBe(
      `${NOW.toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric" })} ${time}`,
    );
  });

  it("writes a relative time in the past and in the future", () => {
    const at = (offsetSeconds: number) =>
      new Date(NOW.getTime() + offsetSeconds * 1000);

    expect(formatDiscordTimestamp(at(-30), "R")).toBe("30 seconds ago");
    expect(formatDiscordTimestamp(at(-60), "R")).toBe("1 minute ago");
    expect(formatDiscordTimestamp(at(-5 * 60), "R")).toBe("5 minutes ago");
    expect(formatDiscordTimestamp(at(-3 * 3600), "R")).toBe("3 hours ago");
    expect(formatDiscordTimestamp(at(-2 * 86400), "R")).toBe("2 days ago");
    expect(formatDiscordTimestamp(at(2 * 3600), "R")).toBe("in 2 hours");
  });
});
