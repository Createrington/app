import { screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { RenderRecords } from "@createrington/shared/render";
import { RecordsRender } from "@/features/render/records-render";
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

const RECORDS: RenderRecords = {
  contestedKeys: 1234,
  players: [
    {
      username: "Steve",
      uuid: "8667ba71-b85a-4004-af54-457a9734eed7",
      tagCode: null,
      value: 40,
    },
    {
      username: "Alex",
      uuid: "ec561538-f3fd-461d-aff5-086b22154bce",
      tagCode: null,
      value: 1,
    },
  ],
};

function renderRecords(answer: unknown) {
  return renderWith(<RecordsRender />, {
    path: "/render/records",
    answers: { "GET /api/render/records": answer },
  });
}

describe("RecordsRender", () => {
  beforeAll(() => {
    loadImagesInstantly();
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("ranks the record holders over the contested stats", async () => {
    renderRecords(RECORDS);

    expect(
      await screen.findByRole("heading", { name: "Most #1 Placements" }),
    ).toBeTruthy();
    expect(screen.getByText("Across 1,234 contested stats")).toBeTruthy();
    expect(screen.getByText("40 records")).toBeTruthy();
    expect(screen.getByText("1 record")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Alex" })).toBeTruthy();
  });

  it("says when no stat is contested yet", async () => {
    renderRecords({ contestedKeys: 0, players: [] });

    expect(await screen.findByText("No contested stats yet")).toBeTruthy();
  });

  it("marks a failed render for the screenshot worker", async () => {
    const { container } = renderRecords(
      () => new Response(null, { status: 500 }),
    );

    await vi.waitFor(() =>
      expect(container.querySelector("#render-unavailable")).toBeTruthy(),
    );
    expect(screen.queryByText("Loading...")).toBeNull();
  });
});
