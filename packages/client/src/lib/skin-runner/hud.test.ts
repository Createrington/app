import { describe, expect, it } from "vitest";
import { BANNER, drawHud, type HudFrame } from "@/lib/skin-runner/hud";
import type { View } from "@/lib/skin-runner/view";

const FRAME: HudFrame = {
  state: "running",
  paused: false,
  touchUi: false,
  skinFailed: false,
  score: 0,
  best: 0,
  newBest: false,
  milestoneT: 0,
  levelName: "OVERWORLD",
  bannerT: 0,
  deathT: 0,
};

function textsOf(patch: Partial<HudFrame>, time = 0): string[] {
  const texts: string[] = [];
  const ctx = {
    font: "",
    textAlign: "left",
    textBaseline: "top",
    globalAlpha: 1,
    fillStyle: "",
    fillText: (value: string) => {
      if (texts[texts.length - 1] !== value) texts.push(value);
    },
    fillRect: () => undefined,
    measureText: (value: string) => ({ width: value.length * 8 }),
  };
  const view: View = {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    W: 800,
    H: 384,
    texel: 4,
    groundPx: 328,
    worldWidth: 200,
    scroll: 0,
    time,
    nightMix: 0,
  };
  drawHud(view, "Minecraft", { ...FRAME, ...patch });
  return texts;
}

describe("drawHud", () => {
  it("says the skin is loading and hides the score until it is ready", () => {
    expect(textsOf({ state: "loading", score: 12, best: 40 })).toEqual([
      "LOADING SKIN...",
    ]);
  });

  it("asks for a refresh when the skin could not be loaded", () => {
    expect(textsOf({ state: "loading", skinFailed: true })).toEqual([
      "SKIN UNAVAILABLE, REFRESH TO RETRY",
    ]);
  });

  it("invites the player to start, with the hint for their input", () => {
    expect(textsOf({ state: "idle" })[0]).toBe("PRESS SPACE OR TAP TO RUN");
    expect(textsOf({ state: "idle", touchUi: true })[0]).toBe("TAP TO RUN");
  });

  it("pads the score to five digits and shows the best beside it once there is one", () => {
    expect(textsOf({ score: 42.9 })).toEqual(["00042"]);
    expect(textsOf({ score: 42.9, best: 1234 })).toEqual(["00042", "HI 01234"]);
  });

  it("blinks the score after passing a milestone", () => {
    expect(textsOf({ score: 100, milestoneT: 0.5 }, 0.13)).toEqual([]);
    expect(textsOf({ score: 100, milestoneT: 0.5 }, 0.25)).toEqual(["00100"]);
  });

  it("shows the pause screen while paused", () => {
    expect(textsOf({ paused: true, score: 5 })).toEqual([
      "PAUSED",
      "PRESS SPACE TO RESUME",
      "00005",
    ]);
    expect(textsOf({ paused: true, touchUi: true })[1]).toBe("TAP TO RESUME");
  });

  it("names the level while its banner is up", () => {
    expect(textsOf({ levelName: "THE NETHER", bannerT: BANNER / 2 })).toEqual([
      "THE NETHER",
      "00000",
    ]);
  });

  it("waits a moment after death before showing game over", () => {
    expect(textsOf({ state: "dead", deathT: 0.2, score: 10 })).toEqual([
      "00010",
    ]);
  });

  it("shows the score against the best after an ordinary run", () => {
    expect(
      textsOf({ state: "dead", deathT: 1, score: 10, best: 90 }).slice(0, 3),
    ).toEqual([
      "GAME OVER",
      "SCORE 00010   BEST 00090",
      "PRESS SPACE TO RETRY",
    ]);
  });

  it("celebrates a new best", () => {
    expect(
      textsOf({
        state: "dead",
        deathT: 1,
        score: 120,
        best: 120,
        newBest: true,
        touchUi: true,
      }).slice(0, 3),
    ).toEqual(["GAME OVER", "NEW BEST 00120", "TAP TO RETRY"]);
  });
});
