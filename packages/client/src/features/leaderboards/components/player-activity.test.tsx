import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlayerActivity } from "@/features/leaderboards/components/player-activity";
import type { RouterOutput } from "@/lib/trpc";
import { fails } from "@/test/backend";
import { renderWith } from "@/test/render";

type Activity = RouterOutput["public"]["leaderboards"]["activity"];

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

const OFFLINE: Activity = {
  online: false,
  currentSessionSeconds: null,
  totalSeconds: 3600 * 250 + 60 * 15,
  currentStreak: 4,
  mostActiveDay: "Saturday",
  days: { "2026-11-27": 5400, "2026-11-20": 1800 },
  today: "2026-11-28",
};

function renderActivity(activity: Activity | ReturnType<typeof fails>) {
  return renderWith(<PlayerActivity minecraftUuid={UUID} />, {
    answers: { "public.leaderboards.activity": activity },
  });
}

function pill(label: string) {
  return screen.getByText(label).parentElement!.textContent;
}

describe("PlayerActivity", () => {
  it("sums the player's playtime and streak", async () => {
    renderActivity(OFFLINE);

    expect(await screen.findByText("Total")).toBeTruthy();
    expect(pill("Total")).toBe("Total250h 15m");
    expect(pill("Streak")).toBe("Streak4 days");
    expect(pill("Most active")).toBe("Most activeSaturday");
    expect(pill("Status")).toBe("StatusOffline");
  });

  it("shows the running session of an online player", async () => {
    renderActivity({ ...OFFLINE, online: true, currentSessionSeconds: 2700 });

    expect(await screen.findByText("Session")).toBeTruthy();
    expect(pill("Session")).toBe("Session0h 45m");
  });

  it("says N/A when there is no most active day yet", async () => {
    renderActivity({ ...OFFLINE, mostActiveDay: null });

    await screen.findByText("Most active");
    expect(pill("Most active")).toBe("Most activeN/A");
  });

  it("totals the last year on the heatmap", async () => {
    renderActivity(OFFLINE);

    expect(
      await screen.findByRole("img", { name: "2h 0m played in the last year" }),
    ).toBeTruthy();
    expect(screen.getByText("2h 0m in the last year")).toBeTruthy();
  });

  it("describes a day when hovered", async () => {
    renderActivity(OFFLINE);
    const grid = await screen.findByRole("img");
    const cells = [...grid.children];

    fireEvent.pointerEnter(cells[cells.length - 3]);

    expect(screen.getByText("Fri, Nov 27, 2026: 1h 30m")).toBeTruthy();
  });

  it("says a hovered day had no playtime", async () => {
    renderActivity(OFFLINE);
    const grid = await screen.findByRole("img");
    const cells = [...grid.children];

    fireEvent.pointerEnter(cells[cells.length - 2]);

    expect(screen.getByText("Sat, Nov 28, 2026: no playtime")).toBeTruthy();
  });

  it("says when the activity cannot be loaded", async () => {
    renderActivity(fails("NOT_FOUND"));

    expect(await screen.findByText("Could not load activity.")).toBeTruthy();
  });
});
