import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PLAYER, PLAYER_HINT_KEY } from "@/lib/player-hint";
import type { RunnerState } from "@/lib/skin-runner";

function urlOf(input: RequestInfo | URL | undefined): string {
  if (input instanceof Request) return input.url;
  return input instanceof URL ? input.href : (input ?? "");
}

const runner = vi.hoisted(() => ({
  mount: vi.fn(),
  onStateChange: null as ((state: RunnerState) => void) | null,
}));

vi.mock("@/lib/skin-runner", () => ({
  mountSkinRunner: (
    canvas: HTMLCanvasElement,
    options: { onStateChange: (state: RunnerState) => void },
  ) => {
    runner.mount(canvas, options);
    runner.onStateChange = options.onStateChange;
    return { destroy: () => undefined, getState: () => "loading" };
  },
}));

const RELOAD_KEY = "skin-runner:maintenance-reloads";
const POLL_MS = 15_000;
const RELOAD_DELAY_MS = 1_500;

const fetchMock = vi.fn<typeof fetch>();

function healthy(): Response {
  return new Response("{}", {
    headers: { "content-type": "application/json" },
  });
}

function stillDeploying(): Response {
  return new Response("<html>maintenance</html>", {
    headers: { "content-type": "text/html" },
  });
}

async function boot() {
  await import("@/maintenance/main");
}

function banner(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`missing #${id}`);
  return element;
}

function reloads(): number {
  return Number(sessionStorage.getItem(RELOAD_KEY)?.split(":")[0] ?? 0);
}

describe("maintenance page", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    document.body.innerHTML = [
      '<canvas id="runner"></canvas>',
      '<p id="deploying">Deploying</p>',
      '<p id="back-online" hidden>Back online</p>',
    ].join("");
    runner.onStateChange = null;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
    runner.mount.mockReset();
    document.body.innerHTML = "";
    window.history.replaceState({}, "", "/");
  });

  it("runs the skin runner with the last signed in player", async () => {
    localStorage.setItem(
      PLAYER_HINT_KEY,
      JSON.stringify({ uuid: "8667ba71", username: "Steve" }),
    );

    await boot();

    expect(runner.mount).toHaveBeenCalledWith(
      document.getElementById("runner"),
      expect.objectContaining({ uuid: "8667ba71", username: "Steve" }),
    );
  });

  it("falls back to the default player for a first-time visitor", async () => {
    await boot();

    expect(runner.mount).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining(DEFAULT_PLAYER),
    );
  });

  it("checks the health of the app every fifteen seconds while it is down", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(stillDeploying()));
    await boot();

    await vi.advanceTimersByTimeAsync(POLL_MS - 1);
    expect(fetchMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(urlOf(fetchMock.mock.calls[0]?.[0])).toMatch(
      /^\/api\/health\?probe=\d+$/,
    );
    expect(fetchMock.mock.calls[0]?.[1]).toEqual({ cache: "no-store" });

    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(banner("back-online").hidden).toBe(true);
  });

  it("keeps checking when the health check cannot reach the server", async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(healthy());
    await boot();

    await vi.advanceTimersByTimeAsync(2 * POLL_MS);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(banner("back-online").hidden).toBe(false);
  });

  it("announces the app is back and reloads while the player is not mid-run", async () => {
    fetchMock.mockResolvedValue(healthy());
    await boot();

    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(banner("deploying").hidden).toBe(true);
    expect(banner("back-online").hidden).toBe(false);
    expect(reloads()).toBe(0);

    await vi.advanceTimersByTimeAsync(RELOAD_DELAY_MS);
    expect(reloads()).toBe(1);

    await vi.advanceTimersByTimeAsync(10 * POLL_MS);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("waits for the player's run to end before reloading", async () => {
    fetchMock.mockResolvedValue(healthy());
    await boot();
    runner.onStateChange?.("running");

    await vi.advanceTimersByTimeAsync(POLL_MS + RELOAD_DELAY_MS);
    expect(banner("back-online").hidden).toBe(false);
    expect(reloads()).toBe(0);

    runner.onStateChange?.("dead");
    await vi.advanceTimersByTimeAsync(RELOAD_DELAY_MS);
    expect(reloads()).toBe(1);
  });

  it("calls off a pending reload when the player starts another run", async () => {
    fetchMock.mockResolvedValue(healthy());
    await boot();

    await vi.advanceTimersByTimeAsync(POLL_MS);
    runner.onStateChange?.("running");
    await vi.advanceTimersByTimeAsync(RELOAD_DELAY_MS);

    expect(reloads()).toBe(0);
  });

  it("counts reloads within ten minutes and stops after three", async () => {
    sessionStorage.setItem(RELOAD_KEY, `3:${Date.now() - 60_000}`);
    fetchMock.mockResolvedValue(healthy());

    await boot();
    await vi.advanceTimersByTimeAsync(5 * POLL_MS);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("starts counting again once the old reloads are over ten minutes ago", async () => {
    sessionStorage.setItem(RELOAD_KEY, `3:${Date.now() - 11 * 60_000}`);
    fetchMock.mockResolvedValue(healthy());
    await boot();

    await vi.advanceTimersByTimeAsync(POLL_MS + RELOAD_DELAY_MS);

    expect(reloads()).toBe(1);
  });

  it("does not poll when opened directly as the maintenance page", async () => {
    window.history.replaceState({}, "", "/maintenance.html");
    fetchMock.mockResolvedValue(healthy());

    await boot();
    await vi.advanceTimersByTimeAsync(5 * POLL_MS);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
