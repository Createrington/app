import { screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { RenderTop } from "@createrington/shared/render";
import { TopRender } from "@/features/render/top-render";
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

function player(username: string, value: number) {
  return {
    username,
    uuid: `00000000-0000-4000-8000-${username.padStart(12, "0")}`,
    tagCode: null,
    value,
  };
}

const TOP: RenderTop = {
  category: "minecraft:custom",
  item: "minecraft:walk_one_cm",
  displayTitle: "Most Walked",
  players: [
    player("Steve", 1_234_500_00),
    player("Alex", 50_000),
    player("Notch", 900),
  ],
};

function renderTop(answer: unknown = TOP) {
  return renderWith(<TopRender />, {
    path: "/render/top?category=custom&item=walk_one_cm",
    answers: { "GET /api/render/top": answer },
  });
}

describe("TopRender", () => {
  beforeAll(() => {
    loadImagesInstantly();
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("stands the top three on a podium with their stat", async () => {
    const { backend } = renderTop();

    expect(
      await screen.findByRole("heading", { name: "Most Walked" }),
    ).toBeTruthy();
    expect(screen.getByRole("img", { name: "Steve" })).toBeTruthy();
    expect(screen.getByText("1,234.5 km")).toBeTruthy();
    expect(screen.getByText("500 m")).toBeTruthy();
    expect(screen.getByText("9 m")).toBeTruthy();
    const query = backend.inputsOf("GET /api/render/top")[0] as URLSearchParams;
    expect(query.get("category")).toBe("custom");
    expect(query.get("item")).toBe("walk_one_cm");
  });

  it("puts the winner in the middle of the podium", async () => {
    renderTop();

    await screen.findByRole("heading", { name: "Most Walked" });
    expect(
      screen
        .getAllByRole("img", { name: /Steve|Alex|Notch/ })
        .map((img) => img.getAttribute("alt")),
    ).toEqual(["Alex", "Steve", "Notch"]);
  });

  it("stands fewer players when fewer hold the stat", async () => {
    renderTop({ ...TOP, players: [player("Steve", 100)] });

    expect(await screen.findByRole("img", { name: "Steve" })).toBeTruthy();
    expect(screen.queryByText("#2")).toBeNull();
  });

  it("says when nobody holds the stat", async () => {
    renderTop({ ...TOP, players: [] });

    expect(
      await screen.findByText("No players found for this stat"),
    ).toBeTruthy();
  });

  it("waits on the loading screen until the data arrives", () => {
    renderTop(new Promise(() => {}));

    expect(screen.getByText("Loading...")).toBeTruthy();
  });
});
