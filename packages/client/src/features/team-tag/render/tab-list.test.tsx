import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { PlateDesign } from "@createrington/shared/team-tag";
import type {
  Bitmap,
  Glyph,
  PlateAssets,
} from "@/features/team-tag/render/assets";
import {
  renderPlateStrip,
  renderTabList,
  type TabRow,
} from "@/features/team-tag/render/tab-list";

function bitmap(width: number, height: number): Bitmap {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

function glyph(advance: number): Glyph {
  return { bitmap: bitmap(0, 0), advance };
}

const LOGO = { width: 159, height: 44 } as HTMLImageElement;

const ASSETS: PlateAssets = {
  vanilla: new Map([
    ["a", glyph(6)],
    ["b", glyph(5)],
    ["?", glyph(4)],
  ]),
  plateColumns: { edge: glyph(1), rivet: glyph(1), fill: glyph(1) },
  plateLetters: new Map([["A", glyph(5)]]),
  pings: Array.from({ length: 5 }, () => bitmap(10, 8)),
  steveHead: bitmap(8, 8),
  logo: LOGO,
  logoShadow: {} as HTMLCanvasElement,
};

const ROW: TabRow = {
  name: "ab",
  nameColor: 0xffffff,
  head: bitmap(8, 8),
  pingMs: 30,
  design: null,
};

const DESIGN: PlateDesign = {
  style: "riveted",
  tag: "AAAA",
  plate: 0xd9a441,
  letters: 0x3b230e,
  plateFade: null,
  letterFade: null,
};

const drawn: unknown[] = [];
const fills: string[] = [];

function fakeContext() {
  return {
    clearRect: () => undefined,
    fillRect: function (this: { fillStyle: string }) {
      fills.push(this.fillStyle);
    },
    drawImage: (image: unknown) => drawn.push(image),
    putImageData: () => undefined,
    fillStyle: "",
    imageSmoothingEnabled: true,
    imageSmoothingQuality: "low",
  };
}

function tabList(
  options: Partial<Parameters<typeof renderTabList>[1]> = {},
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  renderTabList(canvas, {
    rows: [ROW],
    guiScale: 3,
    backdrop: null,
    assets: ASSETS,
    cssWidth: 1000,
    logo: false,
    ...options,
  });
  return canvas;
}

describe("tab list render", () => {
  beforeAll(() => {
    vi.stubGlobal(
      "ImageData",
      class {
        constructor(
          readonly data: Uint8ClampedArray,
          readonly width: number,
          readonly height: number,
        ) {}
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => fakeContext() as unknown as CanvasRenderingContext2D,
    );
  });

  beforeEach(() => {
    drawn.length = 0;
    fills.length = 0;
  });

  afterAll(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("draws at the chosen GUI scale across the whole width", () => {
    const canvas = tabList();

    expect(canvas.width).toBe(999);
    expect(canvas.height).toBe(31 * 3);
  });

  it("drops the GUI scale until the list fits", () => {
    const canvas = tabList({ cssWidth: 100 });

    expect(canvas.width).toBe(100);
    expect(canvas.height).toBe(31);
  });

  it("puts the server logo above the list when there is room", () => {
    const canvas = tabList({ logo: true });

    expect(canvas.height).toBe(77 * 3);
    expect(drawn).toContain(LOGO);
  });

  it("leaves the logo out when it would force a smaller scale", () => {
    const canvas = tabList({ logo: true, cssWidth: 300 });

    expect(canvas.width).toBe(300);
    expect(canvas.height).toBe(31 * 3);
    expect(drawn).not.toContain(LOGO);
  });

  it("scales the list up to fill a fixed frame", () => {
    const canvas = tabList({ cssWidth: 400, cssHeight: 200, logo: true });

    expect(canvas.width).toBe(405);
    expect(canvas.height).toBe(207);
    expect(drawn).not.toContain(LOGO);
  });

  it("paints a dark backdrop without a backdrop image", () => {
    tabList();

    expect(fills).toEqual(["#16151a"]);
  });

  it("never squeezes the list below its own width, plate included", () => {
    const plain = tabList({ cssWidth: 60 });
    const plated = tabList({
      rows: [{ ...ROW, design: DESIGN }],
      cssWidth: 60,
    });

    expect(plain.width).toBe(63);
    expect(plated.width).toBe(97);
  });
});

describe("plate strip render", () => {
  beforeAll(() => {
    vi.stubGlobal(
      "ImageData",
      class {
        constructor(
          readonly data: Uint8ClampedArray,
          readonly width: number,
          readonly height: number,
        ) {}
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => fakeContext() as unknown as CanvasRenderingContext2D,
    );
  });

  afterAll(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("sizes a bare plate to the plate and its padding", () => {
    const canvas = document.createElement("canvas");

    renderPlateStrip(canvas, { design: DESIGN, zoom: 2, assets: ASSETS });

    expect(canvas.width).toBe((2 * 2 + 32) * 2);
    expect(canvas.height).toBe((2 * 2 + 9) * 2);
  });

  it("makes room for the head and the name", () => {
    const canvas = document.createElement("canvas");

    renderPlateStrip(canvas, {
      design: DESIGN,
      name: "ab",
      head: bitmap(8, 8),
      zoom: 1,
      assets: ASSETS,
      bare: true,
    });

    expect(canvas.width).toBe(9 + 34 + 11);
    expect(canvas.height).toBe(9);
  });
});
