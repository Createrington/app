import { screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { RenderActivity } from "@createrington/shared/render";
import { ActivityRender } from "@/features/render/activity-render";
import { renderWith } from "@/test/render";

const ACTIVITY: RenderActivity = {
  username: "Steve",
  uuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  tagCode: null,
  online: false,
  currentSessionSeconds: null,
  totalSeconds: 3600 * 250 + 60 * 15,
  currentStreak: 1,
  mostActiveDay: "Saturday",
  days: { "2026-11-27": 5400 },
  today: "2026-11-28",
};

function pill(label: string) {
  return screen.getByText(label).parentElement!.textContent;
}

function renderActivity(activity: RenderActivity = ACTIVITY) {
  return renderWith(<ActivityRender />, {
    path: "/render/activity?player=Steve",
    answers: { "GET /api/render/activity": activity },
  });
}

describe("ActivityRender", () => {
  beforeAll(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const src = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "src",
    )!;
    vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(
      function (this: HTMLImageElement, value: string) {
        src.set!.call(this, value);
        queueMicrotask(() => this.dispatchEvent(new Event("load")));
      },
    );
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("sums the player's playtime", async () => {
    renderActivity();

    expect(await screen.findByRole("heading", { name: "Steve" })).toBeTruthy();
    expect(pill("Total")).toBe("Total250h 15m");
    expect(pill("Streak")).toBe("Streak1 day");
    expect(pill("Most Active")).toBe("Most ActiveSaturday");
    expect(screen.getByText("Offline")).toBeTruthy();
    expect(screen.queryByText("Session")).toBeNull();
  });

  it("adds the running session of an online player", async () => {
    renderActivity({ ...ACTIVITY, online: true, currentSessionSeconds: 1800 });

    expect(await screen.findByText("Online")).toBeTruthy();
    expect(pill("Session")).toBe("Session0h 30m");
  });

  it("titles each day of the heatmap with its playtime", async () => {
    renderActivity();

    expect(await screen.findByTitle("2026-11-27: 1h 30m")).toBeTruthy();
    expect(screen.getByTitle("2026-11-28: 0h 0m")).toBeTruthy();
  });
});
