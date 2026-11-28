import { describe, expect, it } from "vitest";
import {
  builderReducer,
  INITIAL_STATE,
  payloadOf,
  type BuilderState,
} from "@/features/admin/tools/embed-builder/builder-state";
import {
  DEFAULT_EMBED,
  snapshotOf,
} from "@/features/admin/tools/embed-builder/payload";

const preset = { id: 4, name: "Rules", categoryId: 2 };

const loaded: BuilderState = builderReducer(INITIAL_STATE, {
  type: "load",
  preset,
  payload: { kind: "embed", embed: { ...DEFAULT_EMBED, title: "Rules" } },
  snapshot: "saved",
});

describe("builderReducer", () => {
  it("loads a preset with its name, category and saved snapshot", () => {
    expect(loaded).toMatchObject({
      kind: "embed",
      embed: { title: "Rules" },
      activePreset: preset,
      presetName: "Rules",
      selectedCategoryId: 2,
      savedSnapshot: "saved",
    });
  });

  it("keeps the other mode's document when switching mode", () => {
    const withTree = builderReducer(loaded, {
      type: "setComponents",
      update: [{ type: "text", content: "Hi" }],
    });
    const switched = builderReducer(
      builderReducer(withTree, { type: "setKind", kind: "components" }),
      { type: "setKind", kind: "embed" },
    );

    expect(switched.embed.title).toBe("Rules");
    expect(switched.components).toEqual([{ type: "text", content: "Hi" }]);
  });

  it("applies an updater to the embed", () => {
    const next = builderReducer(loaded, {
      type: "setEmbed",
      update: (prev) => ({ ...prev, description: "Be kind" }),
    });

    expect(next.embed).toMatchObject({
      title: "Rules",
      description: "Be kind",
    });
  });

  it("detaches the preset when a message is imported", () => {
    const next = builderReducer(loaded, {
      type: "import",
      payload: {
        kind: "components",
        components: { components: [{ type: "text", content: "Hi" }] },
      },
    });

    expect(next).toMatchObject({
      kind: "components",
      embed: DEFAULT_EMBED,
      activePreset: null,
      presetName: "",
      selectedCategoryId: null,
      savedSnapshot: "",
    });
  });

  it("records the saved snapshot and keeps a typed rename otherwise", () => {
    const renamed = builderReducer(loaded, {
      type: "setPresetName",
      name: "Rules v2",
    });
    const next = builderReducer(renamed, { type: "saved", snapshot: "new" });

    expect(next.savedSnapshot).toBe("new");
    expect(next.presetName).toBe("Rules v2");
  });

  it("adopts a newly created preset on save", () => {
    const next = builderReducer(INITIAL_STATE, {
      type: "saved",
      snapshot: "new",
      preset: { id: 9, name: "Welcome", categoryId: null },
    });

    expect(next).toMatchObject({
      activePreset: { id: 9, name: "Welcome", categoryId: null },
      presetName: "Welcome",
      savedSnapshot: "new",
    });
  });

  it("moves the active preset to another category", () => {
    const next = builderReducer(loaded, {
      type: "movePreset",
      categoryId: null,
    });

    expect(next.activePreset?.categoryId).toBeNull();
    expect(next.selectedCategoryId).toBeNull();
  });

  it("starts over on reset but keeps the chosen bot", () => {
    const withChannel = builderReducer(loaded, {
      type: "setChannel",
      channelId: "123",
    });

    expect(builderReducer(withChannel, { type: "reset" })).toEqual(
      INITIAL_STATE,
    );
  });

  it("leaves a message without a preset alone when asked to move it", () => {
    expect(
      builderReducer(INITIAL_STATE, { type: "movePreset", categoryId: 3 }),
    ).toBe(INITIAL_STATE);
  });

  it("takes the newer version of an unedited preset that changed elsewhere", () => {
    const unedited = {
      ...loaded,
      savedSnapshot: snapshotOf(payloadOf(loaded)),
    };
    const latest = {
      kind: "embed" as const,
      embed: { ...DEFAULT_EMBED, title: "Rules v2" },
    };

    const next = builderReducer(unedited, {
      type: "presetChanged",
      presetId: preset.id,
      payload: latest,
      snapshot: snapshotOf(latest),
    });

    expect(next.embed.title).toBe("Rules v2");
    expect(next.savedSnapshot).toBe(snapshotOf(latest));
  });

  it("keeps the admin's edits when their preset changed elsewhere", () => {
    const latest = {
      kind: "embed" as const,
      embed: { ...DEFAULT_EMBED, title: "Rules v2" },
    };

    const next = builderReducer(loaded, {
      type: "presetChanged",
      presetId: preset.id,
      payload: latest,
      snapshot: "latest",
    });

    expect(next.embed.title).toBe("Rules");
    expect(next.savedSnapshot).toBe("latest");
  });

  it("ignores a change to a preset that is not open", () => {
    expect(
      builderReducer(loaded, {
        type: "presetChanged",
        presetId: 99,
        payload: { kind: "embed", embed: DEFAULT_EMBED },
        snapshot: "other",
      }),
    ).toBe(loaded);
  });

  it("keeps the message as a new one when its preset is deleted", () => {
    const next = builderReducer(loaded, {
      type: "presetDeleted",
      presetId: preset.id,
    });

    expect(next.embed.title).toBe("Rules");
    expect(next.activePreset).toBeNull();
    expect(next.presetName).toBe("");
    expect(next.savedSnapshot).toBe("");
  });

  it("ignores the deletion of a preset that is not open", () => {
    expect(
      builderReducer(loaded, { type: "presetDeleted", presetId: 99 }),
    ).toBe(loaded);
  });
});

describe("payloadOf", () => {
  it("sends only the document of the current mode", () => {
    const payload = payloadOf({ ...loaded, kind: "embed" });

    expect(payload).toEqual({ kind: "embed", embed: loaded.embed });
    expect(snapshotOf(payload)).toBe(JSON.stringify(loaded.embed));
  });
});
