import { useState } from "react";
import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createLayer,
  DEFAULT_OUTPUT,
  DEFAULT_RENDER,
} from "@/features/admin/tools/title-generator/engine/settings";
import { useTitleProject } from "@/features/admin/tools/title-generator/hooks/use-title-project";
import { renderHookWith, renderWith } from "@/test/render";

const STORAGE_KEY = "title-generator-project";

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  };
}

function store(value: unknown) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
}

function stored() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as {
    version: number;
    layers: { text: string; customTexture: string | null }[];
  };
}

function Editor() {
  const project = useTitleProject();
  return (
    <button onClick={() => project.addLayer("top")}>
      {project.layers.length} texts
    </button>
  );
}

function OpenLater() {
  const [open, setOpen] = useState(false);
  return open ? (
    <Editor />
  ) : (
    <button onClick={() => setOpen(true)}>Open</button>
  );
}

function texts(layers: { text: string }[]) {
  return layers.map((layer) => layer.text);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useTitleProject", () => {
  it("starts from the Createrington wordmark", () => {
    const { result } = renderHookWith(() => useTitleProject());

    expect(texts(result.current.layers)).toEqual([
      "Minecraft",
      "CreAterington",
    ]);
    expect(result.current.selectedLayer.text).toBe("Minecraft");
    expect(result.current.render).toEqual(DEFAULT_RENDER);
    expect(result.current.output).toEqual(DEFAULT_OUTPUT);
  });

  it("picks the saved title back up", () => {
    store({
      version: 1,
      layers: [
        createLayer({ id: "one", text: "Saved" }),
        createLayer({ id: "two", text: "Second" }),
      ],
      selectedId: "two",
      render: { ...DEFAULT_RENDER, resolution: 720 },
      output: { ...DEFAULT_OUTPUT, padding: 12 },
    });

    const { result } = renderHookWith(() => useTitleProject());

    expect(texts(result.current.layers)).toEqual(["Saved", "Second"]);
    expect(result.current.selectedLayer.id).toBe("two");
    expect(result.current.render.resolution).toBe(720);
    expect(result.current.output.padding).toBe(12);
  });

  it("fills in settings an older save does not have", () => {
    store({ version: 1, layers: [{ id: "one", text: "Old" }] });

    const { result } = renderHookWith(() => useTitleProject());

    expect(result.current.layers[0]).toMatchObject({
      text: "Old",
      font: "minecraft-ten",
      texture: "cracked",
    });
    expect(result.current.selectedLayer.id).toBe("one");
  });

  it("drops saved modes it no longer knows", () => {
    store({
      version: 1,
      layers: [createLayer({ text: "Saved" })],
      render: { view: "sideways" },
      output: { mode: "poster", minecraftMode: "1.8" },
    });

    const { result } = renderHookWith(() => useTitleProject());

    expect(result.current.render.view).toBe("tilted");
    expect(result.current.output.mode).toBe("normal");
    expect(result.current.output.minecraftMode).toBe("1.20");
  });

  it("ignores a save from another version or with no layers", () => {
    store({ version: 2, layers: [createLayer({ text: "Future" })] });
    const future = renderHookWith(() => useTitleProject());
    expect(texts(future.result.current.layers)).toContain("Minecraft");
    future.unmount();

    store({ version: 1, layers: [] });
    const empty = renderHookWith(() => useTitleProject());
    expect(texts(empty.result.current.layers)).toContain("Minecraft");
  });

  it("saves the title without the uploaded images", () => {
    const { result } = renderHookWith(() => useTitleProject());

    act(() =>
      result.current.updateLayer(result.current.layers[0].id, {
        text: "Changed",
        customTexture: "data:image/png;base64,AA",
      }),
    );

    expect(result.current.layers[0].customTexture).toBe(
      "data:image/png;base64,AA",
    );
    expect(stored().version).toBe(1);
    expect(stored().layers[0]).toMatchObject({
      text: "Changed",
      customTexture: null,
    });
  });

  it("updates a layer through a function of its current state", () => {
    const { result } = renderHookWith(() => useTitleProject());
    const id = result.current.layers[1].id;

    act(() =>
      result.current.updateLayer(id, (layer) => ({
        ...layer,
        text: `${layer.text}!`,
      })),
    );

    expect(result.current.layers[1].text).toBe("CreAterington!");
  });

  it("adds a text on the next free row of its type and selects it", () => {
    const { result } = renderHookWith(() => useTitleProject());

    act(() => result.current.addLayer("top"));
    act(() => result.current.addLayer("small"));

    const [, , top, small] = result.current.layers;
    expect(top).toMatchObject({ text: "Text", type: "top", row: 1 });
    expect(small).toMatchObject({ type: "small", row: 0 });
    expect(result.current.selectedLayer.id).toBe(small.id);
  });

  it("stops adding rows past the tenth", () => {
    store({
      version: 1,
      layers: [createLayer({ text: "High", row: 10 })],
    });
    const { result } = renderHookWith(() => useTitleProject());

    act(() => result.current.addLayer("top"));

    expect(result.current.layers[1].row).toBe(10);
  });

  it("puts a duplicate right after the original and selects it", () => {
    const { result } = renderHookWith(() => useTitleProject());
    const original = result.current.layers[0];

    act(() => result.current.duplicateLayer(original.id));

    expect(texts(result.current.layers)).toEqual([
      "Minecraft",
      "Minecraft",
      "CreAterington",
    ]);
    expect(result.current.layers[1].id).not.toBe(original.id);
    expect(result.current.selectedLayer.id).toBe(result.current.layers[1].id);
  });

  it("selects the text above the one removed", () => {
    const { result } = renderHookWith(() => useTitleProject());
    const [first, second] = result.current.layers;
    act(() => result.current.selectLayer(second.id));

    act(() => result.current.removeLayer(second.id));

    expect(texts(result.current.layers)).toEqual(["Minecraft"]);
    expect(result.current.selectedLayer.id).toBe(first.id);
  });

  it("keeps the selection when another text is removed", () => {
    const { result } = renderHookWith(() => useTitleProject());
    const [first, second] = result.current.layers;

    act(() => result.current.removeLayer(second.id));

    expect(result.current.selectedLayer.id).toBe(first.id);
  });

  it("never removes the last text", () => {
    const { result } = renderHookWith(() => useTitleProject());
    act(() => result.current.removeLayer(result.current.layers[1].id));

    act(() => result.current.removeLayer(result.current.layers[0].id));

    expect(texts(result.current.layers)).toEqual(["Minecraft"]);
  });

  it("moves a text up and down but not past the ends", () => {
    const { result } = renderHookWith(() => useTitleProject());
    const [first] = result.current.layers;

    act(() => result.current.moveLayer(first.id, 1));
    expect(texts(result.current.layers)).toEqual([
      "CreAterington",
      "Minecraft",
    ]);

    act(() => result.current.moveLayer(first.id, 1));
    expect(texts(result.current.layers)).toEqual([
      "CreAterington",
      "Minecraft",
    ]);

    act(() => result.current.moveLayer(first.id, -1));
    expect(texts(result.current.layers)).toEqual([
      "Minecraft",
      "CreAterington",
    ]);
  });

  it("merges render and output changes into the current settings", () => {
    const { result } = renderHookWith(() => useTitleProject());

    act(() => result.current.setRender({ view: "flat" }));
    act(() => result.current.setOutput({ padding: 30 }));

    expect(result.current.render).toEqual({ ...DEFAULT_RENDER, view: "flat" });
    expect(result.current.output).toEqual({ ...DEFAULT_OUTPUT, padding: 30 });
  });

  it("goes back to the wordmark and counts the reset", () => {
    const { result } = renderHookWith(() => useTitleProject());
    act(() => result.current.addLayer("top"));
    act(() => result.current.setRender({ resolution: 480 }));

    act(() => result.current.resetProject());

    expect(texts(result.current.layers)).toEqual([
      "Minecraft",
      "CreAterington",
    ]);
    expect(result.current.render).toEqual(DEFAULT_RENDER);
    expect(result.current.revision).toBe(1);
  });

  it("warns once when the browser will not save the title", async () => {
    vi.stubGlobal("localStorage", {
      ...memoryStorage(),
      setItem: () => {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      },
    });
    const { user } = renderWith(<OpenLater />);

    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(screen.getByRole("button", { name: "2 texts" }));
    await user.click(screen.getByRole("button", { name: "3 texts" }));

    expect(screen.getByRole("button", { name: "4 texts" })).toBeTruthy();
    expect(
      await screen.findAllByText(
        "Changes to this title can't be saved in this browser",
      ),
    ).toHaveLength(1);
  });
});
