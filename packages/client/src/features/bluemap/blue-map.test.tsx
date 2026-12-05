import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fails } from "@/test/backend";
import { renderWith, type RenderOptions } from "@/test/render";

async function renderMap(mapUrl: string, options: RenderOptions = {}) {
  vi.stubEnv("VITE_BLUEMAP_URL", mapUrl);
  vi.resetModules();
  const { BlueMap } = await import("@/features/bluemap/blue-map");
  return renderWith(<BlueMap />, options);
}

function frame() {
  return screen.getByTitle<HTMLIFrameElement>("BlueMap Viewer");
}

afterEach(() => {
  vi.unstubAllEnvs();
  window.history.replaceState(null, "", "/");
});

describe("BlueMap", () => {
  it("checks a same-origin map and shows it once the frame loads", async () => {
    const { backend } = await renderMap("/bluemap", {
      answers: { "GET /bluemap/settings.json": { version: "5" } },
    });

    expect(screen.getByText("Loading map...")).toBeTruthy();
    await waitFor(() =>
      expect(backend.routes()).toContain("GET /bluemap/settings.json"),
    );
    fireEvent.load(frame());

    await waitFor(() =>
      expect(screen.queryByText("Loading map...")).toBeNull(),
    );
    expect(frame().getAttribute("src")).toBe("/bluemap");
  });

  it("says the map is unavailable when its settings cannot be read", async () => {
    await renderMap("/bluemap", {
      answers: { "GET /bluemap/settings.json": fails("SERVICE_UNAVAILABLE") },
    });

    expect(await screen.findByText("Map Unavailable")).toBeTruthy();
    expect(screen.queryByTitle("BlueMap Viewer")).toBeNull();
  });

  it("trusts a map on another origin without checking it", async () => {
    const { backend } = await renderMap("https://map.example.com");

    fireEvent.load(frame());

    await waitFor(() =>
      expect(screen.queryByText("Loading map...")).toBeNull(),
    );
    expect(backend.routes()).toEqual([]);
  });

  it("opens the map at the position in the page link", async () => {
    window.history.replaceState(null, "", "/map#world:10:64:20");

    await renderMap("https://map.example.com");

    expect(frame().getAttribute("src")).toBe(
      "https://map.example.com#world:10:64:20",
    );
  });

  it("copies the position the player moves to into the page link", async () => {
    window.history.replaceState(null, "", "/map");
    await renderMap("https://map.example.com");
    const child = frame().contentWindow;
    if (!child) throw new Error("The map frame has no window");

    fireEvent.load(frame());
    child.location.hash = "#world:5:70:5";
    fireEvent(child, new HashChangeEvent("hashchange"));

    await waitFor(() =>
      expect(window.location.pathname + window.location.hash).toBe(
        "/map#world:5:70:5",
      ),
    );
  });

  it("stops copying the position after the player leaves the map page", async () => {
    window.history.replaceState(null, "", "/map");
    await renderMap("https://map.example.com");
    const child = frame().contentWindow;
    if (!child) throw new Error("The map frame has no window");

    fireEvent.load(frame());
    window.history.replaceState(null, "", "/rules");
    child.location.hash = "#world:1:1:1";
    fireEvent(child, new HashChangeEvent("hashchange"));

    expect(window.location.pathname + window.location.hash).toBe("/rules");
  });
});
