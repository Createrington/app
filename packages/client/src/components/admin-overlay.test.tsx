import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminOverlay } from "@/components/admin-overlay";
import type { RouterOutput } from "@/lib/trpc";
import { ADMIN, PLAYER, renderWith, type RenderOptions } from "@/test/render";

type Overlay = NonNullable<RouterOutput["admin"]["overlay"]["get"]>;
type Token = RouterOutput["admin"]["overlay"]["token"]["get"];

interface InitOptions {
  project: string;
  apiUrl: string;
  token: () => Promise<string>;
  routePattern: () => string | null;
}

const OVERLAY: Overlay = {
  scriptUrl: "https://overlay.example.test/loader.js",
  apiUrl: "https://overlay.example.test",
  globalName: "TestOverlay",
  maskAttribute: "data-overlay-mask",
  project: "app",
};

const globals = window as unknown as Record<string, unknown>;

function loader(): HTMLScriptElement | null {
  return document.head.querySelector<HTMLScriptElement>(
    `script[src="${OVERLAY.scriptUrl}"]`,
  );
}

async function loaded(): Promise<HTMLScriptElement> {
  return vi.waitFor(() => {
    const script = loader();
    if (!script) throw new Error("The loader was not added");
    return script;
  });
}

function fail(script: HTMLScriptElement) {
  script.dispatchEvent(new Event("error"));
}

async function initWith(options: RenderOptions): Promise<InitOptions> {
  const init = vi.fn();
  globals[OVERLAY.globalName] = { init };
  renderWith(<AdminOverlay />, {
    user: ADMIN,
    ...options,
    answers: { "admin.overlay.get": OVERLAY, ...options.answers },
  });
  const script = await loaded();
  script.dispatchEvent(new Event("load"));
  const [initOptions] = init.mock.calls[0] as [InitOptions];
  fail(script);
  return initOptions;
}

afterEach(() => {
  const script = loader();
  if (script) fail(script);
  delete globals[OVERLAY.globalName];
});

describe("AdminOverlay", () => {
  it("loads nothing for a player", async () => {
    const { backend } = renderWith(<AdminOverlay />, { user: PLAYER });

    await Promise.resolve();
    expect(backend.routes()).toEqual([]);
    expect(loader()).toBeNull();
  });

  it("adds the overlay loader for an admin", async () => {
    renderWith(<AdminOverlay />, {
      user: ADMIN,
      answers: { "admin.overlay.get": OVERLAY },
    });

    expect((await loaded()).async).toBe(true);
  });

  it("loads nothing while the overlay is not configured", async () => {
    const { backend } = renderWith(<AdminOverlay />, {
      user: ADMIN,
      answers: { "admin.overlay.get": null },
    });

    await waitFor(() =>
      expect(backend.routes()).toContain("admin.overlay.get"),
    );
    expect(loader()).toBeNull();
  });

  it("can add the loader again after it failed to load", async () => {
    const first = renderWith(<AdminOverlay />, {
      user: ADMIN,
      answers: { "admin.overlay.get": OVERLAY },
    });
    fail(await loaded());
    expect(loader()).toBeNull();
    first.unmount();

    renderWith(<AdminOverlay />, {
      user: ADMIN,
      answers: { "admin.overlay.get": OVERLAY },
    });

    expect(await loaded()).toBeTruthy();
  });

  it("starts the overlay with its project and address once the loader runs", async () => {
    const options = await initWith({});

    expect(options).toMatchObject({
      project: OVERLAY.project,
      apiUrl: OVERLAY.apiUrl,
    });
  });

  it("hands the overlay a token fetched on demand", async () => {
    const options = await initWith({
      answers: { "admin.overlay.token.get": "signed-token" satisfies Token },
    });

    await expect(options.token()).resolves.toBe("signed-token");
  });

  it("refuses a token while the server has none to give", async () => {
    const options = await initWith({
      answers: { "admin.overlay.token.get": null satisfies Token },
    });

    await expect(options.token()).rejects.toThrow("Unavailable");
  });

  it("reports the route pattern rather than the concrete path", async () => {
    const options = await initWith({
      path: "/admin/players/8667ba71",
      route: "/admin/players/:id",
    });

    expect(options.routePattern()).toBe("/admin/players/:id");
  });

  it("matches a parameter that was encoded in the path", async () => {
    const options = await initWith({
      path: "/players/Steve%20Builder/stats",
      route: "/players/:name/stats",
    });

    expect(options.routePattern()).toBe("/players/:name/stats");
  });

  it("collapses the rest of a splat route into a star", async () => {
    const options = await initWith({
      path: "/guides/getting-started/trains",
      route: "/guides/*",
    });

    expect(options.routePattern()).toBe("/guides/*");
  });
});
