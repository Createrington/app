import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { HeatmapChart } from "@/features/admin/servers/components/charts/heatmap-chart";
import { renderWith } from "@/test/render";

type Point = RouterOutput["admin"]["servers"]["heatmap"]["heatmap"][number];

function at(year: number, month: number, day: number, hour: number) {
  return new Date(year, month - 1, day, hour).toISOString();
}

describe("HeatmapChart", () => {
  it("adds up players that fall on the same weekday and hour", () => {
    const data: Point[] = [
      { hourStart: at(2026, 11, 23, 14), uniquePlayers: 3, totalSeconds: 600 },
      { hourStart: at(2026, 11, 16, 14), uniquePlayers: 2, totalSeconds: 600 },
      { hourStart: at(2026, 11, 28, 9), uniquePlayers: 1, totalSeconds: 60 },
    ];

    renderWith(<HeatmapChart data={data} />);

    expect(screen.getByTitle("Mon 14:00 - 5 players")).toBeTruthy();
    expect(screen.getByTitle("Sat 9:00 - 1 players")).toBeTruthy();
    expect(screen.getByTitle("Sun 0:00 - 0 players")).toBeTruthy();
  });

  it("draws a cell for every hour of every day", () => {
    renderWith(<HeatmapChart data={[]} />);

    expect(screen.getAllByTitle(/ - 0 players$/)).toHaveLength(7 * 24);
  });
});
