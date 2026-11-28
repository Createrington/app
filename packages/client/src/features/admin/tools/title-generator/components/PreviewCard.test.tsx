import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PreviewCard } from "@/features/admin/tools/title-generator/components/PreviewCard";
import { renderWith } from "@/test/render";

const PNG = new Blob([new Uint8Array(2048)], { type: "image/png" });

let toBlobResult: Blob | null = PNG;
let downloads: string[] = [];

function output(width = 400, height = 100) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

beforeEach(() => {
  toBlobResult = PNG;
  downloads = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () =>
      ({ drawImage: () => undefined }) as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    (callback) => callback(toBlobResult),
  );
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
  URL.createObjectURL = vi.fn(() => "blob:title");
  URL.revokeObjectURL = vi.fn();
  vi.stubGlobal(
    "ClipboardItem",
    class {
      constructor(public items: Record<string, Blob>) {}
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

function setup(props: Partial<Parameters<typeof PreviewCard>[0]> = {}) {
  return renderWith(
    <PreviewCard
      output={output()}
      current
      rendering={false}
      error={null}
      loading={false}
      fileName="minecraft_createrington"
      {...props}
    />,
  );
}

function button(name: string) {
  return screen.getByRole("button", { name });
}

describe("PreviewCard", () => {
  it("says it is rendering while the fonts load", () => {
    setup({ output: null, loading: true });

    expect(screen.getByText("Rendering...")).toBeTruthy();
  });

  it("asks for text when there is nothing to show", () => {
    setup({ output: null });

    expect(
      screen.getByText("Nothing to render yet. Add some text."),
    ).toBeTruthy();
    expect(button("Download PNG")).toHaveProperty("disabled", true);
  });

  it("shows why the render failed", () => {
    setup({ error: "WebGL is not available" });

    expect(screen.getByText("WebGL is not available")).toBeTruthy();
  });

  it("names the image size and file size once the png is ready", async () => {
    setup();

    expect(await screen.findByText("400 x 100 · 2.0 KB")).toBeTruthy();
  });

  it("downloads the png under the title's name", async () => {
    const { user } = setup();
    await waitFor(() =>
      expect(button("Download PNG")).toHaveProperty("disabled", false),
    );

    await user.click(button("Download PNG"));

    expect(downloads).toEqual(["minecraft_createrington.png"]);
  });

  it("copies the png to the clipboard", async () => {
    const { user } = setup();
    await waitFor(() =>
      expect(button("Copy")).toHaveProperty("disabled", false),
    );

    await user.click(button("Copy"));

    expect(await screen.findByText("Title copied to clipboard")).toBeTruthy();
  });

  it("keeps the buttons off while the preview is out of date", async () => {
    setup({ current: false });

    await screen.findByText("400 x 100 · 2.0 KB");
    expect(button("Copy")).toHaveProperty("disabled", true);
    expect(button("Download PNG")).toHaveProperty("disabled", true);
  });

  it("keeps the buttons off when the png cannot be made", async () => {
    toBlobResult = null;
    setup();

    expect(await screen.findByText("400 x 100")).toBeTruthy();
    expect(button("Download PNG")).toHaveProperty("disabled", true);
  });
});
