import { waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Catalog } from "@/features/admin/tools/title-generator/engine/assets";
import { renderTitle } from "@/features/admin/tools/title-generator/engine/render";
import {
  createLayer,
  DEFAULT_OUTPUT,
  DEFAULT_RENDER,
} from "@/features/admin/tools/title-generator/engine/settings";
import type {
  OutputSettings,
  TitleFont,
  TitleLayer,
} from "@/features/admin/tools/title-generator/engine/types";
import { useTitleRender } from "@/features/admin/tools/title-generator/hooks/use-title-render";
import { renderHookWith } from "@/test/render";

vi.mock("@/features/admin/tools/title-generator/engine/render", () => ({
  MAX_RENDER_SIZE: 4096,
  MAX_ANTIALIAS_RESOLUTION: 2048,
  renderTitle: vi.fn(),
}));

vi.mock("@/features/admin/tools/title-generator/engine/texture", () => ({
  makeTexture: vi.fn(() => Promise.resolve(document.createElement("canvas"))),
}));

const CHARACTERS_ROUTE =
  "GET /ewanhowell5195/MinecraftTitleGenerator/ebc3f4187f5be57e4c25ea3cd9b0b350eceb996a/fonts/minecraft-ten/characters.json";

const FONT: TitleFont = {
  id: "minecraft-ten",
  name: "Minecraft Ten",
  faces: [],
  ends: [],
  height: 44,
  border: 266,
  textureWidth: 1000,
  textureHeight: 320,
  baseFont: "minecraft-ten",
  variants: [],
};

const CATALOG: Catalog = {
  fonts: { "minecraft-ten": FONT },
  baseFonts: ["minecraft-ten"],
  tileables: [],
};

const CHARACTERS = {
  a: [{ from: [0, 0, 0], to: [6, 44, 4], faces: { north: [0, 0, 16, 16] } }],
};

const render = vi.mocked(renderTitle);

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element;
}

function fakeContext() {
  return new Proxy(
    {},
    {
      get: (_target, key) =>
        key === "getImageData"
          ? (_x: number, _y: number, w: number, h: number) => ({
              data: new Uint8ClampedArray(w * h * 4).fill(255),
            })
          : () => undefined,
      set: () => true,
    },
  );
}

beforeEach(() => {
  render.mockReset();
  render.mockImplementation(() => canvas(400, 100));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => fakeContext() as CanvasRenderingContext2D,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

function setup(
  initial: {
    layers?: TitleLayer[];
    output?: OutputSettings;
    catalog?: Catalog;
  } = {},
) {
  let props = {
    layers: [createLayer({ text: "a" })],
    output: DEFAULT_OUTPUT,
    catalog: CATALOG as Catalog | undefined,
    ...initial,
  };
  const hook = renderHookWith(
    () =>
      useTitleRender(props.layers, DEFAULT_RENDER, props.output, props.catalog),
    { answers: { [CHARACTERS_ROUTE]: CHARACTERS } },
  );
  return {
    ...hook,
    update(patch: Partial<typeof props>) {
      props = { ...props, ...patch };
      hook.rerender();
    },
  };
}

describe("useTitleRender", () => {
  it("waits for the fonts before rendering anything", async () => {
    const { result } = setup({ catalog: undefined });

    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(result.current).toEqual({
      image: null,
      output: null,
      current: false,
      error: null,
      rendering: false,
    });
    expect(render).not.toHaveBeenCalled();
  });

  it("renders the title and lays it out with the output settings", async () => {
    const { result } = setup({ output: { ...DEFAULT_OUTPUT, padding: 10 } });

    await waitFor(() => expect(result.current.output).not.toBeNull());

    expect(result.current.output?.width).toBe(420);
    expect(result.current.output?.height).toBe(120);
    expect(result.current.current).toBe(true);
    expect(result.current.rendering).toBe(false);
    expect(render).toHaveBeenCalledWith(
      [expect.objectContaining({ mesh: expect.anything() })],
      DEFAULT_RENDER,
    );
  });

  it("shows why a render failed", async () => {
    render.mockImplementation(() => {
      throw new Error("WebGL is not available");
    });
    const { result } = setup();

    await waitFor(() =>
      expect(result.current.error).toBe("WebGL is not available"),
    );
    expect(result.current.output).toBeNull();
    expect(result.current.rendering).toBe(false);
  });

  it("lays the same render out again when only the output changes", async () => {
    const { result, update } = setup();
    await waitFor(() => expect(result.current.output).not.toBeNull());

    update({ output: { ...DEFAULT_OUTPUT, mode: "square" } });

    expect(result.current.output?.width).toBe(400);
    expect(result.current.output?.height).toBe(400);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it("renders once after a burst of edits", async () => {
    const { result, update } = setup();

    update({ layers: [createLayer({ text: "aa" })] });
    update({ layers: [createLayer({ text: "aaa" })] });
    await waitFor(() => expect(result.current.output).not.toBeNull());

    expect(render).toHaveBeenCalledTimes(1);
    expect(render.mock.calls[0][0][0].mesh.cubes).toHaveLength(3);
  });
});
