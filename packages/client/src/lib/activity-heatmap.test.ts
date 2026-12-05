import { describe, expect, it } from "vitest";
import {
  buildHeatmapGrid,
  heatmapLevel,
  parseHeatmapDate,
} from "@/lib/activity-heatmap";

describe("buildHeatmapGrid", () => {
  it("lays the grid out around the server's day, not the viewer's", () => {
    const { weeks } = buildHeatmapGrid(
      { "2026-11-26": 3600, "2026-11-20": 60 },
      2,
      "2026-11-26",
    );
    const days = weeks.flat();

    expect(days[0].date).toBe("2026-11-16");
    expect(days[days.length - 1].date).toBe("2026-11-29");
    expect(days.find((day) => day.date === "2026-11-26")).toEqual({
      date: "2026-11-26",
      seconds: 3600,
      future: false,
    });
    expect(days.find((day) => day.date === "2026-11-27")?.future).toBe(true);
    expect(days.reduce((sum, day) => sum + day.seconds, 0)).toBe(3660);
  });

  it("starts each column on a Monday, even when today is a Sunday", () => {
    const { weeks } = buildHeatmapGrid({}, 1, "2026-11-29");

    expect(weeks).toHaveLength(1);
    expect(weeks[0].map((day) => day.date)).toEqual([
      "2026-11-23",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
    ]);
    expect(weeks[0].every((day) => !day.future)).toBe(true);
  });

  it("ignores playtime recorded for days after today", () => {
    const { weeks } = buildHeatmapGrid({ "2026-11-28": 900 }, 1, "2026-11-26");

    expect(weeks[0].find((day) => day.date === "2026-11-28")).toEqual({
      date: "2026-11-28",
      seconds: 0,
      future: true,
    });
  });

  it("labels the column where each month first appears", () => {
    const { monthLabels } = buildHeatmapGrid({}, 6, "2026-11-26");

    expect(monthLabels).toEqual([
      { label: "Oct", col: 0 },
      { label: "Nov", col: 2 },
    ]);
  });
});

describe("heatmapLevel", () => {
  it.each([
    [0, 0],
    [-5, 0],
    [1, 1],
    [3599, 1],
    [3600, 2],
    [7199, 2],
    [7200, 3],
    [14399, 3],
    [14400, 4],
    [86400, 4],
  ])("puts %i seconds on level %i", (seconds, level) => {
    expect(heatmapLevel(seconds)).toBe(level);
  });
});

describe("parseHeatmapDate", () => {
  it("reads a date-only string as local midnight", () => {
    const date = parseHeatmapDate("2026-03-09");

    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2026, 2, 9,
    ]);
    expect(date.getHours()).toBe(0);
  });
});
