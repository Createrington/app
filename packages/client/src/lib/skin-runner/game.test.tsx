import { fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountSkinRunner, type RunnerState } from "@/lib/skin-runner";

const BEST_KEY = "skin-runner:best";
const FRAME_MS = 16;

let imagesLoad = true;
let texts: string[] = [];

class FakeImage {
  crossOrigin: string | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  width = 64;
  height = 64;

  set src(_value: string) {
    queueMicrotask(() => (imagesLoad ? this.onload : this.onerror)?.());
  }
}

function fakeContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const gradient = { addColorStop: () => undefined };
  const state: Record<string | symbol, unknown> = {
    fillText: (value: string) => void texts.push(value),
    measureText: (value: string) => ({ width: value.length * 8 }),
    getImageData: () => ({
      data: new Uint8ClampedArray(
        Math.max(1, canvas.width * canvas.height) * 4,
      ).fill(255),
      width: canvas.width,
      height: canvas.height,
    }),
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient,
  };
  return new Proxy(state, {
    get: (target, key) => (key in target ? target[key] : () => undefined),
    set: (target, key, value) => {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

let canvas: HTMLCanvasElement;
let states: RunnerState[];

function mount() {
  states = [];
  const handle = mountSkinRunner(canvas, {
    uuid: "8667ba71-b85a-4004-af54-457a9734eed7",
    username: "Steve",
    onStateChange: (state) => states.push(state),
  });
  return handle;
}

async function play(ms: number) {
  await vi.advanceTimersByTimeAsync(ms);
}

async function loaded(handle: ReturnType<typeof mount>) {
  await vi.waitFor(() => expect(handle.getState()).toBe("idle"));
}

function pressJump() {
  fireEvent.keyDown(window, { code: "Space" });
  fireEvent.keyUp(window, { code: "Space" });
}

function lastScore(): number {
  const scores = shownSince().filter((text) => /^\d{5}$/.test(text));
  return Number(scores[scores.length - 1]);
}

function shownSince(): string[] {
  const shown = texts;
  texts = [];
  return shown;
}

const nativeGetContext = Reflect.get(
  HTMLCanvasElement.prototype,
  "getContext",
) as unknown;

describe("mountSkinRunner", () => {
  let handle: ReturnType<typeof mount> | null = null;

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "setTimeout",
        "clearTimeout",
        "Date",
        "performance",
      ],
    });
    imagesLoad = true;
    texts = [];
    vi.stubGlobal("Image", FakeImage);
    Reflect.set(
      HTMLCanvasElement.prototype,
      "getContext",
      function (this: HTMLCanvasElement) {
        return fakeContext(this);
      },
    );
    canvas = document.createElement("canvas");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 800, 384),
    );
    document.body.append(canvas);
  });

  afterEach(() => {
    Reflect.set(HTMLCanvasElement.prototype, "getContext", nativeGetContext);
    handle?.destroy();
    handle = null;
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("loads the skin, then waits for the first jump", async () => {
    handle = mount();
    expect(handle.getState()).toBe("loading");

    await loaded(handle);
    await play(FRAME_MS * 2);

    expect(states).toEqual(["idle"]);
    expect(shownSince()).toContain("PRESS SPACE OR TAP TO RUN");
  });

  it("asks for a refresh when the skin cannot be loaded at all", async () => {
    imagesLoad = false;
    handle = mount();

    await play(500);

    expect(handle.getState()).toBe("loading");
    expect(shownSince()).toContain("SKIN UNAVAILABLE, REFRESH TO RETRY");
  });

  it("starts running on a jump and counts the score up", async () => {
    handle = mount();
    await loaded(handle);

    pressJump();
    await play(1000);

    expect(handle.getState()).toBe("running");
    expect(lastScore()).toBeGreaterThan(5);
  });

  it("ends the run on the first obstacle it does not jump and records a new best", async () => {
    handle = mount();
    await loaded(handle);
    pressJump();

    await vi.waitFor(
      async () => {
        await play(500);
        expect(handle?.getState()).toBe("dead");
      },
      { timeout: 10_000 },
    );
    await play(1000);

    expect(states).toEqual(["idle", "running", "dead"]);
    expect(Number(localStorage.getItem(BEST_KEY))).toBeGreaterThan(0);
    const shown = shownSince();
    expect(shown).toContain("GAME OVER");
    expect(shown.some((text) => text.startsWith("NEW BEST"))).toBe(true);
  });

  it("only restarts after the death pause, facing sideways straight away", async () => {
    handle = mount();
    await loaded(handle);
    pressJump();
    await vi.waitFor(
      async () => {
        await play(500);
        expect(handle?.getState()).toBe("dead");
      },
      { timeout: 10_000 },
    );

    pressJump();
    await play(FRAME_MS * 2);
    expect(handle.getState()).toBe("dead");

    await play(1000);
    pressJump();
    await play(FRAME_MS * 2);
    expect(handle.getState()).toBe("running");
  });

  it("shows the best score from earlier visits", async () => {
    localStorage.setItem(BEST_KEY, "1234");
    handle = mount();
    await loaded(handle);
    pressJump();

    await play(200);

    expect(shownSince()).toContain("HI 01234");
  });

  it("pauses when the tab is hidden and resumes on the next press", async () => {
    handle = mount();
    await loaded(handle);
    pressJump();
    await play(300);

    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    fireEvent(document, new Event("visibilitychange"));
    await play(FRAME_MS * 2);
    expect(shownSince()).toContain("PAUSED");
    await play(500);
    const paused = lastScore();

    pressJump();
    await play(500);

    expect(lastScore()).toBeGreaterThan(paused);
    expect(handle.getState()).toBe("running");
  });

  it("stops reacting once destroyed", async () => {
    handle = mount();
    await loaded(handle);

    handle.destroy();
    pressJump();
    await play(500);

    expect(handle.getState()).toBe("idle");
    expect(states).toEqual(["idle"]);
  });
});
