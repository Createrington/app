import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { AnalyticsTab } from "@/features/admin/servers/components/tabs/analytics-tab";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Servers = RouterOutput["admin"]["servers"];

const ACTIVITY: Servers["activity"] = {
  activity: [
    { date: "2026-11-27", uniquePlayers: 12, totalHours: 30.25 },
    { date: "2026-11-28", uniquePlayers: 8, totalHours: 10 },
  ],
  summary: {
    peakDailyPlayers: 12,
    avgDailyPlayers: 10,
    activeDays: 2,
    totalDays: 30,
  },
};

const EMPTY_ACTIVITY: Servers["activity"] = {
  activity: [],
  summary: {
    peakDailyPlayers: 0,
    avgDailyPlayers: 0,
    activeDays: 0,
    totalDays: 30,
  },
};

const HEATMAP: Servers["heatmap"] = {
  heatmap: [
    {
      hourStart: "2026-11-27T14:00:00.000Z",
      uniquePlayers: 4,
      totalSeconds: 3600,
    },
  ],
};

function renderTab(activity: unknown, heatmap: unknown) {
  return renderWith(<AnalyticsTab serverId={1} />, {
    answers: {
      "admin.servers.activity": activity,
      "admin.servers.heatmap": heatmap,
    },
    user: ADMIN,
  });
}

describe("AnalyticsTab", () => {
  it("summarises the last thirty days", async () => {
    const { backend } = renderTab(ACTIVITY, HEATMAP);

    expect(await screen.findByText("Peak Daily Players")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByText("/ 30")).toBeTruthy();
    expect(await screen.findAllByTitle(/players$/)).toHaveLength(7 * 24);
    expect(backend.inputsOf("admin.servers.activity")).toEqual([
      { serverId: 1, days: 30 },
    ]);
  });

  it("loads both charts again for a new time range", async () => {
    const { user, backend } = renderTab(ACTIVITY, HEATMAP);

    await screen.findByText("Peak Daily Players");
    await user.click(screen.getByRole("combobox"));
    await user.click(
      await screen.findByRole("option", { name: "Last 7 days" }),
    );

    await waitFor(() =>
      expect(backend.inputsOf("admin.servers.heatmap")).toContainEqual({
        serverId: 1,
        days: 7,
      }),
    );
    expect(backend.inputsOf("admin.servers.activity")).toContainEqual({
      serverId: 1,
      days: 7,
    });
  });

  it("says when there is no data for the period", async () => {
    renderTab(EMPTY_ACTIVITY, { heatmap: [] });

    expect(
      await screen.findByText("No activity data for this period"),
    ).toBeTruthy();
    expect(
      await screen.findByText("No heatmap data for this period"),
    ).toBeTruthy();
  });

  it("shows each chart's error on its own", async () => {
    renderTab(ACTIVITY, fails("INTERNAL_SERVER_ERROR", "Heatmap failed"));

    expect(await screen.findByText("Heatmap failed")).toBeTruthy();
    expect(screen.getByText("Peak Daily Players")).toBeTruthy();
  });
});
