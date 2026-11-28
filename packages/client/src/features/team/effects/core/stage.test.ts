import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SkinViewer } from "skinview3d";
import { stage, type StageMember } from "@/features/team/effects/core/stage";

function member(username: string): StageMember {
  return {
    username,
    viewer: {} as SkinViewer,
    card: null,
    isBusy: () => false,
    playGuest: () => null,
    notice: () => undefined,
  };
}

function fakeFrames() {
  let now = 0;
  let next = 1;
  const pending = new Map<number, FrameRequestCallback>();
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    pending.set(next, callback);
    return next++;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => pending.delete(id));
  return {
    pending: () => pending.size,
    step(ms: number) {
      now += ms;
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach((callback) => callback(now));
    },
  };
}

describe("stage", () => {
  const cleanups: (() => void)[] = [];

  beforeEach(() => {
    cleanups.push(
      ...["steve", "alex", "notch"].map((name) => stage.register(member(name))),
    );
  });

  afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => cleanup());
    stage.reset();
    stage.root = null;
    vi.unstubAllGlobals();
  });

  it("lists everyone else on stage", () => {
    expect(stage.others("alex").map((other) => other.username)).toEqual([
      "steve",
      "notch",
    ]);
  });

  it("forgets a member once they leave", () => {
    cleanups.shift()?.();

    expect(stage.all().map((other) => other.username)).toEqual([
      "alex",
      "notch",
    ]);
  });

  it("keeps a newer registration when an old one leaves", () => {
    const replacement = member("steve");
    stage.register(replacement);

    cleanups.shift()?.();

    expect(stage.all()).toContain(replacement);
  });

  it("points everyone else at the focus point", () => {
    stage.focus("steve", () => ({ x: 10, y: 20 }));

    expect(stage.attentionFor("alex")).toEqual({ x: 10, y: 20 });
    expect(stage.attentionFor("steve")).toBeNull();
  });

  it("only lets the source take its focus away", () => {
    stage.focus("steve", () => ({ x: 10, y: 20 }));

    stage.blur("alex");
    expect(stage.attentionFor("alex")).toEqual({ x: 10, y: 20 });

    stage.blur("steve");
    expect(stage.attentionFor("alex")).toBeNull();
  });

  it("shakes the stage and settles back", () => {
    const frames = fakeFrames();
    const root = { style: { translate: "" } };
    stage.root = root as unknown as HTMLElement;

    stage.shake(10, 100);
    frames.step(10);
    expect(root.style.translate).toMatch(/^-?\d+\.\dpx -?\d+\.\dpx$/);

    frames.step(100);
    expect(root.style.translate).toBe("");
    expect(frames.pending()).toBe(0);
  });

  it("lets a weak shake not cut a stronger one short", () => {
    const frames = fakeFrames();
    const root = { style: { translate: "" } };
    stage.root = root as unknown as HTMLElement;

    stage.shake(20, 100);
    stage.shake(2, 10);
    frames.step(50);

    expect(root.style.translate).not.toBe("");
  });

  it("does not shake without a stage", () => {
    const frames = fakeFrames();

    stage.shake(10, 100);

    expect(frames.pending()).toBe(0);
  });

  it("stops a shake on reset", () => {
    const frames = fakeFrames();
    const root = { style: { translate: "" } };
    stage.root = root as unknown as HTMLElement;
    stage.focus("steve", () => ({ x: 0, y: 0 }));

    stage.shake(10, 1000);
    frames.step(10);
    stage.reset();

    expect(root.style.translate).toBe("");
    expect(frames.pending()).toBe(0);
    expect(stage.attentionFor("alex")).toBeNull();
  });
});
