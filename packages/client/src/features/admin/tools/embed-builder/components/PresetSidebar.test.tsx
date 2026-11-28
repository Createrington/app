import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  queryClient,
  trpc,
  type RouterInput,
  type RouterOutput,
} from "@/lib/trpc";
import { PresetSidebar } from "@/features/admin/tools/embed-builder/components/PresetSidebar";
import type { PresetActions } from "@/features/admin/tools/embed-builder/hooks/use-preset-actions";
import type { PresetRow } from "@/features/admin/tools/embed-builder/preset-row";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type ListInput = RouterInput["admin"]["embeds"]["presets"]["list"];
type PresetList = RouterOutput["admin"]["embeds"]["presets"]["list"];
type Categories =
  RouterOutput["admin"]["embeds"]["presets"]["categories"]["list"];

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

const LOOSE: PresetRow = { ...RULES, id: 5, name: "Loose", categoryId: null };

const CATEGORIES: Categories = [
  {
    id: 2,
    name: "Info",
    sortOrder: 0,
    presetCount: 1,
    createdAt: "2026-10-01T10:00:00.000Z",
    updatedAt: "2026-10-01T10:00:00.000Z",
  },
  {
    id: 3,
    name: "Events",
    sortOrder: 1,
    presetCount: 0,
    createdAt: "2026-10-01T10:00:00.000Z",
    updatedAt: "2026-10-01T10:00:00.000Z",
  },
];

function page(items: PresetRow[], total = items.length): PresetList {
  return {
    items,
    pagination: { page: 1, limit: 50, total, totalPages: 1 },
  };
}

function presetsFor(input: ListInput | undefined): PresetList {
  if (!input) return page([]);
  if (input.search) {
    return page(
      [RULES, LOOSE].filter((p) =>
        p.name.toLowerCase().includes(input.search!.toLowerCase()),
      ),
    );
  }
  if (input.categoryId === "uncategorized") {
    return input.limit === 1 ? page([LOOSE].slice(0, 1), 1) : page([LOOSE]);
  }
  if (input.categoryId === 2) return page([RULES]);
  if (input.categoryId === 3) return page([]);
  return page([RULES, LOOSE]);
}

function fakeActions(): PresetActions {
  return {
    handleDuplicatePreset: vi.fn(() => Promise.resolve()),
    handleDeletePreset: vi.fn(() => Promise.resolve()),
    handleCreateCategory: vi.fn(() => Promise.resolve({ id: 6, name: "New" })),
    handleUpdateCategory: vi.fn(() => Promise.resolve() as Promise<never>),
    handleDeleteCategory: vi.fn(() => Promise.resolve()),
    handleSetPresetCategory: vi.fn(),
  };
}

function menuTriggersIn(element: HTMLElement) {
  return within(element)
    .getAllByRole("button")
    .filter((button) => button.getAttribute("aria-haspopup") === "menu");
}

function renderSidebar({
  isDirty = false,
  answers = {},
  forceExpanded = false,
  seedCategories = true,
} = {}) {
  if (seedCategories) {
    queryClient.setQueryData(
      trpc.admin.embeds.presets.categories.list.queryKey(),
      CATEGORIES,
    );
  }
  const actions = fakeActions();
  const onLoad = vi.fn();
  const onNew = vi.fn();
  const rendered = renderWith(
    <PresetSidebar
      activePresetId={undefined}
      isDirty={isDirty}
      onLoad={onLoad}
      onNew={onNew}
      actions={actions}
      forceExpanded={forceExpanded}
    />,
    {
      answers: {
        "admin.embeds.presets.categories.list": CATEGORIES,
        "admin.embeds.presets.list": presetsFor,
        ...answers,
      },
      user: ADMIN,
    },
  );
  return { ...rendered, actions, onLoad, onNew };
}

describe("PresetSidebar", () => {
  it("lists the categories with their counts and the uncategorized presets", async () => {
    renderSidebar();

    expect(await screen.findByRole("button", { name: "Info1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Events0" })).toBeTruthy();
    expect(
      await screen.findByRole("button", { name: "Uncategorized1" }),
    ).toBeTruthy();
  });

  it("says so when the categories cannot be loaded", async () => {
    renderSidebar({
      seedCategories: false,
      answers: {
        "admin.embeds.presets.categories.list": fails("INTERNAL_SERVER_ERROR"),
      },
    });

    expect(
      await screen.findByText("Couldn't load the categories"),
    ).toBeTruthy();
  });

  it("opens a category and loads the preset picked from it", async () => {
    const { user, onLoad, backend } = renderSidebar();

    await user.click(await screen.findByRole("button", { name: "Info1" }));
    await user.click(
      await screen.findByRole("button", { name: "Rules by Alex" }),
    );

    expect(backend.inputsOf("admin.embeds.presets.list")).toContainEqual({
      categoryId: 2,
      limit: 50,
    });
    expect(onLoad).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4, name: "Rules" }),
    );
  });

  it("says a category is empty", async () => {
    const { user } = renderSidebar();

    await user.click(await screen.findByRole("button", { name: "Events0" }));

    expect(await screen.findByText("No presets")).toBeTruthy();
  });

  it("asks before replacing unsaved changes with another preset", async () => {
    const { user, onLoad } = renderSidebar({ isDirty: true });

    await user.click(await screen.findByRole("button", { name: "Info1" }));
    await user.click(
      await screen.findByRole("button", { name: "Rules by Alex" }),
    );

    expect(await screen.findByText("Unsaved changes")).toBeTruthy();
    expect(onLoad).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Discard changes" }));

    expect(onLoad).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4, name: "Rules" }),
    );
  });

  it("keeps the unsaved changes when the admin cancels", async () => {
    const { user, onNew } = renderSidebar({ isDirty: true });

    await user.click(screen.getByRole("button", { name: "New embed" }));
    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(onNew).not.toHaveBeenCalled();
  });

  it("starts a new embed straight away when nothing is unsaved", async () => {
    const { user, onNew } = renderSidebar();

    await user.click(screen.getByRole("button", { name: "New embed" }));

    expect(onNew).toHaveBeenCalledOnce();
  });

  it("searches the presets by name", async () => {
    const { user, backend } = renderSidebar();

    await user.type(screen.getByPlaceholderText("Search presets…"), "loo");

    expect(
      await screen.findByRole("button", { name: "Loose by Alex" }),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.presets.list")).toContainEqual({
      search: "loo",
      limit: 50,
    });
  });

  it("says when no preset matches the search", async () => {
    const { user } = renderSidebar();

    await user.type(screen.getByPlaceholderText("Search presets…"), "zzz");

    expect(await screen.findByText("No presets found")).toBeTruthy();
  });

  it("says so when the search fails", async () => {
    const { user } = renderSidebar({
      answers: {
        "admin.embeds.presets.list": (input: ListInput) =>
          input.search ? fails("INTERNAL_SERVER_ERROR") : presetsFor(input),
      },
    });

    await user.type(screen.getByPlaceholderText("Search presets…"), "rul");

    expect(await screen.findByText("Couldn't search the presets")).toBeTruthy();
  });

  it("duplicates a preset from the list", async () => {
    const { user, actions } = renderSidebar();
    await user.type(screen.getByPlaceholderText("Search presets…"), "rul");
    const row = (await screen.findByRole("button", { name: "Rules by Alex" }))
      .parentElement!;

    const [duplicate] = within(row)
      .getAllByRole("button")
      .filter((button) => !button.hasAttribute("aria-haspopup"))
      .slice(1);
    await user.click(duplicate);

    expect(actions.handleDuplicatePreset).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4, name: "Rules" }),
    );
  });

  it("deletes a preset after confirming", async () => {
    const { user, actions } = renderSidebar();
    await user.type(screen.getByPlaceholderText("Search presets…"), "rul");
    const row = (await screen.findByRole("button", { name: "Rules by Alex" }))
      .parentElement!;

    await user.click(menuTriggersIn(row)[0]);
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(
      await screen.findByText(/This action cannot be undone/),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(actions.handleDeletePreset).toHaveBeenCalledWith(4, "Rules");
  });

  it("creates a category from the name typed in", async () => {
    const { user, actions } = renderSidebar();

    await user.click(screen.getByRole("button", { name: "New category" }));
    const add = screen.getByRole("button", { name: "Add" });
    expect(add).toHaveProperty("disabled", true);
    await user.type(screen.getByPlaceholderText("Category name…"), " News ");
    await user.click(add);

    expect(actions.handleCreateCategory).toHaveBeenCalledWith("News");
    expect(screen.queryByPlaceholderText("Category name…")).toBeNull();
  });

  it("drops the new category form on Escape", async () => {
    const { user, actions } = renderSidebar();

    await user.click(screen.getByRole("button", { name: "New category" }));
    await user.type(screen.getByPlaceholderText("Category name…"), "News");
    await user.keyboard("{Escape}");

    expect(screen.queryByPlaceholderText("Category name…")).toBeNull();
    expect(actions.handleCreateCategory).not.toHaveBeenCalled();
  });

  it("renames a category", async () => {
    const { user, actions } = renderSidebar();
    const info = await screen.findByRole("button", { name: "Info1" });

    await user.click(menuTriggersIn(info.parentElement!)[0]);
    await user.click(await screen.findByRole("menuitem", { name: "Rename" }));
    const input = await screen.findByRole("textbox", { name: "Category name" });
    const rename = screen.getByRole("button", { name: "Rename" });
    expect(rename).toHaveProperty("disabled", true);
    await user.clear(input);
    await user.type(input, "News");
    await user.click(rename);

    expect(actions.handleUpdateCategory).toHaveBeenCalledWith(2, "News");
    await waitFor(() =>
      expect(
        screen.queryByRole("textbox", { name: "Category name" }),
      ).toBeNull(),
    );
  });

  it("deletes a category after confirming", async () => {
    const { user, actions } = renderSidebar();
    const info = await screen.findByRole("button", { name: "Info1" });

    await user.click(menuTriggersIn(info.parentElement!)[0]);
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(
      await screen.findByText(
        /Presets in this category will become uncategorized/,
      ),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(actions.handleDeleteCategory).toHaveBeenCalledWith(2, "Info");
  });

  it("remembers that the rail was collapsed", async () => {
    const { user, unmount } = renderSidebar();

    await user.click(screen.getByRole("button", { name: "Collapse presets" }));
    expect(screen.getByRole("button", { name: "Expand presets" })).toBeTruthy();
    expect(await screen.findByRole("button", { name: "R" })).toBeTruthy();
    unmount();

    renderSidebar();
    expect(screen.getByRole("button", { name: "Expand presets" })).toBeTruthy();
    expect(await screen.findByRole("button", { name: "L" })).toBeTruthy();
  });

  it("loads a recent preset from the collapsed rail", async () => {
    localStorage.setItem("embed-builder.rail-collapsed", "1");
    const { user, onLoad } = renderSidebar();

    await user.click(await screen.findByRole("button", { name: "L" }));

    expect(onLoad).toHaveBeenCalledWith(
      expect.objectContaining({ id: 5, name: "Loose" }),
    );
  });

  it("stays open in the mobile sheet even when the rail was collapsed", async () => {
    localStorage.setItem("embed-builder.rail-collapsed", "1");
    renderSidebar({ forceExpanded: true });

    expect(await screen.findByRole("button", { name: "Info1" })).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Collapse presets" }),
    ).toBeNull();
  });
});
