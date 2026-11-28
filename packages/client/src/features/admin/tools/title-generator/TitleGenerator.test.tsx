import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TitleGenerator } from "@/features/admin/tools/title-generator/TitleGenerator";
import { renderTitle } from "@/features/admin/tools/title-generator/engine/render";
import { createLayer } from "@/features/admin/tools/title-generator/engine/settings";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

vi.mock("@/features/admin/tools/title-generator/engine/render", () => ({
  MAX_RENDER_SIZE: 4096,
  MAX_ANTIALIAS_RESOLUTION: 2048,
  renderTitle: vi.fn(),
}));

vi.mock("@/features/admin/tools/title-generator/engine/texture", () => ({
  makeTexture: vi.fn(() => Promise.resolve(document.createElement("canvas"))),
}));

const REPO = "ewanhowell5195/MinecraftTitleGenerator";
const REVISION = "ebc3f4187f5be57e4c25ea3cd9b0b350eceb996a";
const GITHUB = `GET /${REPO}/${REVISION}`;
const JSDELIVR = `GET /gh/${REPO}@${REVISION}`;
const STORAGE_KEY = "title-generator-project";

const GLYPH = [
  { from: [0, 0, 0], to: [6, 44, 4], faces: { north: [0, 0, 16, 16] } },
];

const CHARACTERS = Object.fromEntries(
  [..."minecraftrgo😳"].map((char) => [char, GLYPH]),
);

const ANSWERS: Answers = {
  [`${GITHUB}/fonts.json`]: [{ id: "minecraft-ten" }],
  [`${GITHUB}/tileables.json`]: { cobblestone: {} },
  [`${GITHUB}/fonts/minecraft-ten/textures.json`]: {
    textures: { flat: {}, cracked: {}, bevelled_gold: {} },
  },
  [`${GITHUB}/fonts/minecraft-ten/characters.json`]: CHARACTERS,
};

const render = vi.mocked(renderTitle);

let downloads: string[] = [];

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element;
}

beforeEach(() => {
  downloads = [];
  render.mockReset();
  render.mockImplementation(() => canvas(640, 160));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () =>
      new Proxy({}, { get: () => () => undefined, set: () => true }) as never,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    (callback) =>
      callback(new Blob([new Uint8Array(10)], { type: "image/png" })),
  );
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
  URL.createObjectURL = vi.fn(() => "blob:title");
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function setup(answers: Answers = ANSWERS) {
  return renderWith(<TitleGenerator />, {
    answers,
    user: ADMIN,
    path: "/admin/tools/title-generator",
  });
}

function texts() {
  const card = screen.getByText("Texts").closest("[data-slot=card]");
  return within(card as HTMLElement);
}

describe("TitleGenerator", () => {
  it("renders the Createrington wordmark and downloads it as a png", async () => {
    const { user } = setup();

    expect(
      await texts().findByRole("button", {
        name: /^Minecraft\s*Top\s*Minecraft Ten$/,
      }),
    ).toBeTruthy();
    expect(
      texts().getByRole("button", { name: /^CreAterington\s*Bottom/ }),
    ).toBeTruthy();
    const download = screen.getByRole("button", { name: "Download PNG" });
    await waitFor(() => expect(download).toHaveProperty("disabled", false));
    expect(screen.getByText("640 x 160 · 10 B")).toBeTruthy();

    await user.click(download);

    expect(downloads).toEqual(["minecraft_createrington.png"]);
    expect(render.mock.lastCall?.[0]).toHaveLength(2);
  });

  it("edits the selected text once the fonts are in", async () => {
    setup();

    const input = await screen.findByPlaceholderText("Minecraft");

    expect((input as HTMLInputElement).value).toBe("Minecraft");
  });

  it("shows why the render failed", async () => {
    render.mockImplementation(() => {
      throw new Error("WebGL is not available");
    });
    setup();

    expect(await screen.findByText("WebGL is not available")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Download PNG" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("fixes a saved text whose texture the font no longer has", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        layers: [createLayer({ id: "saved", text: "Mine", texture: "gone" })],
        selectedId: "saved",
      }),
    );
    setup();

    await waitFor(() =>
      expect(
        JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}").layers[0].texture,
      ).toBe("cracked"),
    );
  });

  it("goes back to the wordmark", async () => {
    const { user } = setup();
    await screen.findByPlaceholderText("Minecraft");

    await user.click(screen.getByRole("button", { name: "Add text" }));
    await user.click(await screen.findByRole("menuitem", { name: /^Small/ }));
    expect(texts().getAllByRole("button", { name: "Delete" })).toHaveLength(3);

    await user.click(screen.getByRole("button", { name: "Reset to wordmark" }));

    expect(texts().getAllByRole("button", { name: "Delete" })).toHaveLength(2);
  });

  it("offers a retry when the fonts cannot be fetched", async () => {
    let online = false;
    const whenOnline = (body: unknown) => () =>
      online ? body : fails("SERVICE_UNAVAILABLE");
    const { user } = setup({
      ...ANSWERS,
      [`${GITHUB}/fonts.json`]: whenOnline(ANSWERS[`${GITHUB}/fonts.json`]),
      [`${GITHUB}/tileables.json`]: whenOnline(
        ANSWERS[`${GITHUB}/tileables.json`],
      ),
      [`${JSDELIVR}/fonts.json`]: fails("SERVICE_UNAVAILABLE"),
      [`${JSDELIVR}/tileables.json`]: fails("SERVICE_UNAVAILABLE"),
    });

    expect(
      await screen.findByText("Unable to load the fonts and textures."),
    ).toBeTruthy();
    online = true;
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByPlaceholderText("Minecraft")).toBeTruthy();
  });
});
