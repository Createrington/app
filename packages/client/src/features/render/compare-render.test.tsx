import { screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { RenderCompare } from "@createrington/shared/render";
import { CompareRender } from "@/features/render/compare-render";
import { SidebarProvider } from "@/components/ui/sidebar";
import { renderWith } from "@/test/render";

function loadImagesInstantly() {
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
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
}

const COMPARE: RenderCompare = {
  player1: {
    username: "Steve",
    uuid: "8667ba71-b85a-4004-af54-457a9734eed7",
    tagCode: null,
    networth: "1500.25",
    playtime: "500h 0m",
    playtimeSeconds: 1_800_000,
    sessions: 300,
    memberSince: "2025-06-01",
  },
  player2: {
    username: "Alex",
    uuid: "ec561538-f3fd-461d-aff5-086b22154bce",
    tagCode: null,
    networth: "20000",
    playtime: "200h 0m",
    playtimeSeconds: 720_000,
    sessions: 1200,
    memberSince: "2024-01-01",
  },
};

function row(label: string) {
  return [...screen.getByText(label).parentElement!.children].map(
    (cell) => cell.textContent,
  );
}

describe("CompareRender", () => {
  beforeAll(() => {
    loadImagesInstantly();
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("lines up both players stat by stat", async () => {
    const { backend } = renderWith(<CompareRender />, {
      path: "/render/compare?player1=Steve&player2=Alex",
      answers: { "GET /api/render/compare": COMPARE },
    });

    expect(await screen.findByText("NETWORTH")).toBeTruthy();
    expect(row("NETWORTH")).toEqual(["$1,500.25", "NETWORTH", "$20,000"]);
    expect(row("PLAYTIME")).toEqual(["500h 0m", "PLAYTIME", "200h 0m"]);
    expect(row("SESSIONS")).toEqual(["300", "SESSIONS", "1,200"]);
    expect(row("MEMBER SINCE")).toEqual([
      "Jun 1, 2025",
      "MEMBER SINCE",
      "Jan 1, 2024",
    ]);
    expect(screen.getByRole("img", { name: "Steve" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Alex" })).toBeTruthy();
    const query = backend.inputsOf(
      "GET /api/render/compare",
    )[0] as URLSearchParams;
    expect(query.get("player1")).toBe("Steve");
    expect(query.get("player2")).toBe("Alex");
  });

  it("refuses a render with only one player", () => {
    const { container, backend } = renderWith(
      <SidebarProvider>
        <CompareRender />
      </SidebarProvider>,
      {
        path: "/render/compare?player1=Steve",
        answers: { "public.gallery.isEnabled": { enabled: false } },
      },
    );

    expect(container.querySelector("#render-unavailable")).toBeTruthy();
    expect(backend.routes()).not.toContain("GET /api/render/compare");
  });
});
