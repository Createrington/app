import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import type { ActivePreset } from "@/features/admin/tools/embed-builder/builder-state";
import { usePresetActions } from "@/features/admin/tools/embed-builder/hooks/use-preset-actions";
import { DEFAULT_EMBED } from "@/features/admin/tools/embed-builder/payload";
import type { PresetRow } from "@/features/admin/tools/embed-builder/preset-row";
import { fails } from "@/test/backend";
import { ADMIN, renderHookWith } from "@/test/render";

type PresetList = RouterOutput["admin"]["embeds"]["presets"]["list"];
type Create = RouterInput["admin"]["embeds"]["presets"]["create"];

const RULES: PresetRow = {
  id: 4,
  name: "Rules",
  kind: "embed",
  data: { title: "Rules" },
  createdBy: "Alex",
  categoryId: 2,
  createdAt: "2026-11-01T10:00:00.000Z",
  updatedAt: "2026-11-02T10:00:00.000Z",
};

function listOf(...names: string[]): PresetList {
  return {
    items: names.map((name, i) => ({ ...RULES, id: 100 + i, name })),
    pagination: {
      page: 1,
      limit: 50,
      total: names.length,
      totalPages: 1,
    },
  };
}

const CREATED: RouterOutput["admin"]["embeds"]["presets"]["create"] = {
  id: 10,
  name: "Rules (copy)",
  kind: "embed",
  categoryId: 2,
};

function renderActions(answers = {}, activePreset: ActivePreset | null = null) {
  const onActivePresetMoved = vi.fn();
  const onActivePresetDeleted = vi.fn();
  const rendered = renderHookWith(
    () =>
      usePresetActions({
        activePreset,
        onActivePresetMoved,
        onActivePresetDeleted,
      }),
    { answers, user: ADMIN },
  );
  return { ...rendered, onActivePresetMoved, onActivePresetDeleted };
}

describe("usePresetActions", () => {
  it("duplicates a preset under the first free copy name", async () => {
    const { result, backend } = renderActions({
      "admin.embeds.presets.list": listOf("Rules", "Rules (copy)"),
      "admin.embeds.presets.create": CREATED,
    });

    await act(() => result.current.handleDuplicatePreset(RULES));

    expect(backend.inputsOf("admin.embeds.presets.list")).toEqual([
      { search: "Rules", limit: 50 },
    ]);
    expect(
      await screen.findByText('Duplicated as "Rules (copy)"'),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.presets.create")).toEqual([
      {
        name: "Rules (copy 2)",
        categoryId: 2,
        kind: "embed",
        embed: { ...DEFAULT_EMBED, title: "Rules" },
      } satisfies Create,
    ]);
  });

  it("numbers a copy of a copy from the original name", async () => {
    const { result, backend } = renderActions({
      "admin.embeds.presets.list": listOf("Rules", "Rules (copy)"),
      "admin.embeds.presets.create": CREATED,
    });

    await act(() =>
      result.current.handleDuplicatePreset({ ...RULES, name: "Rules (copy)" }),
    );

    await screen.findByText('Duplicated as "Rules (copy)"');
    expect(backend.inputsOf("admin.embeds.presets.list")).toEqual([
      { search: "Rules", limit: 50 },
    ]);
    const [input] = backend.inputsOf("admin.embeds.presets.create") as Create[];
    expect(input.name).toBe("Rules (copy 2)");
  });

  it("keeps a copy name within the preset name limit", async () => {
    const long = "x".repeat(100);
    const { result, backend } = renderActions({
      "admin.embeds.presets.list": listOf(),
      "admin.embeds.presets.create": CREATED,
    });

    await act(() =>
      result.current.handleDuplicatePreset({ ...RULES, name: long }),
    );

    await screen.findByText('Duplicated as "Rules (copy)"');
    const [input] = backend.inputsOf("admin.embeds.presets.create") as Create[];
    expect(input.name).toBe(`${"x".repeat(93)} (copy)`);
  });

  it("refuses to duplicate a preset it cannot read", async () => {
    const { result, backend } = renderActions();

    await act(() =>
      result.current.handleDuplicatePreset({
        ...RULES,
        kind: "components",
        data: {},
      }),
    );

    expect(
      await screen.findByText(
        '"Rules" holds a message the builder cannot read',
      ),
    ).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });

  it("says so when the existing names cannot be checked", async () => {
    const { result, backend } = renderActions({
      "admin.embeds.presets.list": fails("INTERNAL_SERVER_ERROR"),
    });

    await act(() => result.current.handleDuplicatePreset(RULES));

    expect(await screen.findByText('Couldn\'t duplicate "Rules"')).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.presets.create")).toEqual([]);
  });

  it("starts a new message when the open preset is deleted", async () => {
    const { result, backend, onActivePresetDeleted } = renderActions(
      { "admin.embeds.presets.delete": undefined },
      { id: 4, name: "Rules", categoryId: 2 },
    );

    await act(() => result.current.handleDeletePreset(4, "Rules"));

    expect(backend.inputsOf("admin.embeds.presets.delete")).toEqual([
      { id: 4 },
    ]);
    expect(onActivePresetDeleted).toHaveBeenCalledOnce();
    expect(await screen.findByText('Preset "Rules" deleted')).toBeTruthy();
  });

  it("keeps the open message when another preset is deleted", async () => {
    const { result, onActivePresetDeleted } = renderActions(
      { "admin.embeds.presets.delete": undefined },
      { id: 4, name: "Rules", categoryId: 2 },
    );

    await act(() => result.current.handleDeletePreset(8, "Other"));

    expect(onActivePresetDeleted).not.toHaveBeenCalled();
  });

  it("moves the open preset out of a deleted category", async () => {
    const { result, backend, onActivePresetMoved } = renderActions(
      { "admin.embeds.presets.categories.delete": undefined },
      { id: 4, name: "Rules", categoryId: 2 },
    );

    await act(() => result.current.handleDeleteCategory(2, "Info"));

    expect(backend.inputsOf("admin.embeds.presets.categories.delete")).toEqual([
      { id: 2 },
    ]);
    expect(onActivePresetMoved).toHaveBeenCalledWith(null);
    expect(await screen.findByText('Category "Info" deleted')).toBeTruthy();
  });

  it("follows the open preset into its new category", async () => {
    const { result, backend, onActivePresetMoved } = renderActions(
      { "admin.embeds.presets.setCategory": undefined },
      { id: 4, name: "Rules", categoryId: 2 },
    );

    act(() => result.current.handleSetPresetCategory(4, 7));

    expect(await screen.findByText("Preset moved")).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.presets.setCategory")).toEqual([
      { presetId: 4, categoryId: 7 },
    ]);
    expect(onActivePresetMoved).toHaveBeenCalledWith(7);
  });

  it("gives back the created category, or nothing when it fails", async () => {
    const { result } = renderActions({
      "admin.embeds.presets.categories.create": (input: { name: string }) =>
        input.name === "Taken"
          ? fails("CONFLICT", "Category already exists")
          : { id: 5, name: input.name },
    });

    let created: unknown;
    await act(async () => {
      created = await result.current.handleCreateCategory("Events");
    });
    expect(created).toEqual({ id: 5, name: "Events" });
    expect(await screen.findByText('Category "Events" created')).toBeTruthy();

    await act(async () => {
      created = await result.current.handleCreateCategory("Taken");
    });
    expect(created).toBeNull();
    expect(await screen.findByText("Category already exists")).toBeTruthy();
  });
});
