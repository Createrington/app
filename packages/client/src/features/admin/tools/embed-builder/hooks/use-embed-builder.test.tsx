import { act, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  EMBED_EMPTY_MESSAGE,
  type EmbedActionButton,
} from "@createrington/shared/api/embed";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { useEmbedBuilder } from "@/features/admin/tools/embed-builder/hooks/use-embed-builder";
import {
  INITIAL_STATE,
  payloadOf,
} from "@/features/admin/tools/embed-builder/builder-state";
import {
  loadDraft,
  saveDraft,
} from "@/features/admin/tools/embed-builder/draft";
import {
  DEFAULT_EMBED,
  snapshotOf,
} from "@/features/admin/tools/embed-builder/payload";
import type { PresetRow } from "@/features/admin/tools/embed-builder/preset-row";
import { fails } from "@/test/backend";
import { ADMIN, renderHookWith, renderWith } from "@/test/render";

type Send = RouterInput["admin"]["embeds"]["send"];
type Create = RouterInput["admin"]["embeds"]["presets"]["create"];
type Update = RouterInput["admin"]["embeds"]["presets"]["update"];

const RULES: PresetRow = {
  id: 4,
  name: "Rules",
  kind: "embed",
  data: { title: "Rules", description: "Be kind" },
  createdBy: "Alex",
  categoryId: 2,
  createdAt: "2026-11-01T10:00:00.000Z",
  updatedAt: "2026-11-02T10:00:00.000Z",
};

const TICKET: EmbedActionButton = {
  label: "Open ticket",
  action: "create_thread",
  channelId: "555",
  threadName: "{username}'s ticket",
  threadMessage: "Hi {user}",
};

const SENT: RouterOutput["admin"]["embeds"]["send"] = { messageId: "m1" };

const CREATED: RouterOutput["admin"]["embeds"]["presets"]["create"] = {
  id: 9,
  name: "Welcome",
  kind: "embed",
  categoryId: 3,
};

function renderBuilder(answers = {}) {
  return renderHookWith(() => useEmbedBuilder(), { answers, user: ADMIN });
}

function Restored() {
  const { state } = useEmbedBuilder();
  return (
    <p>
      {state.embed.title} in {state.channelId}
    </p>
  );
}

beforeEach(() => {
  sessionStorage.clear();
});

describe("useEmbedBuilder", () => {
  it("refuses to send before a channel is picked", async () => {
    const { result, backend } = renderBuilder();
    act(() => result.current.setEmbed({ ...DEFAULT_EMBED, title: "Hi" }));

    let sent = true;
    await act(async () => {
      sent = await result.current.handleSend();
    });

    expect(sent).toBe(false);
    expect(
      await screen.findByText("Please select a target channel"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.send")).toEqual([]);
  });

  it("refuses to send an empty embed", async () => {
    const { result } = renderBuilder();
    act(() => result.current.setChannelId("123"));

    await act(async () => {
      await result.current.handleSend();
    });

    expect(await screen.findByText(EMBED_EMPTY_MESSAGE)).toBeTruthy();
  });

  it("refuses to send an empty components message", async () => {
    const { result } = renderBuilder();
    act(() => {
      result.current.setKind("components");
      result.current.setChannelId("123");
    });

    await act(async () => {
      await result.current.handleSend();
    });

    expect(await screen.findByText("Add at least one component")).toBeTruthy();
  });

  it("asks for a preset before sending action buttons", async () => {
    const { result } = renderBuilder();
    act(() => {
      result.current.setChannelId("123");
      result.current.setEmbed({
        ...DEFAULT_EMBED,
        title: "Support",
        actionButtons: [TICKET],
      });
    });

    await act(async () => {
      await result.current.handleSend();
    });

    expect(
      await screen.findByText(
        "Save as a preset first: action buttons need a preset to function.",
      ),
    ).toBeTruthy();
  });

  it("names the first problem instead of sending a broken embed", async () => {
    const { result, backend } = renderBuilder();
    act(() => {
      result.current.setChannelId("123");
      result.current.setEmbed({
        ...DEFAULT_EMBED,
        title: "Links",
        buttons: [{ label: "Site", url: "" }],
      });
    });

    await act(async () => {
      await result.current.handleSend();
    });

    expect(
      await screen.findByText("A link button is missing a URL."),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.send")).toEqual([]);
  });

  it("sends the embed to the chosen channel with the chosen bot", async () => {
    const { result, backend } = renderBuilder({ "admin.embeds.send": SENT });
    const embed = { ...DEFAULT_EMBED, title: "Hello" };
    act(() => {
      result.current.setChannelId("123");
      result.current.setEmbed(embed);
    });

    let sent = false;
    await act(async () => {
      sent = await result.current.handleSend();
    });

    expect(sent).toBe(true);
    expect(backend.inputsOf("admin.embeds.send")).toEqual([
      { channelId: "123", bot: "main", kind: "embed", embed } satisfies Send,
    ]);
    expect(await screen.findByText("Embed sent (m1)")).toBeTruthy();
  });

  it("links the sent message to the open preset unless told not to", async () => {
    const { result, backend } = renderBuilder({ "admin.embeds.send": SENT });
    act(() => {
      result.current.loadPreset(RULES);
      result.current.setChannelId("123");
    });

    await act(async () => {
      await result.current.handleSend(true);
      await result.current.handleSend(false);
    });

    const [linked, unlinked] = backend.inputsOf("admin.embeds.send") as Send[];
    expect(linked.presetId).toBe(RULES.id);
    expect(unlinked.presetId).toBeUndefined();
  });

  it("reports a send the server refuses", async () => {
    const { result } = renderBuilder({
      "admin.embeds.send": fails("FORBIDDEN", "Missing access to channel"),
    });
    act(() => {
      result.current.setChannelId("123");
      result.current.setEmbed({ ...DEFAULT_EMBED, title: "Hello" });
    });

    let sent = true;
    await act(async () => {
      sent = await result.current.handleSend();
    });

    expect(sent).toBe(false);
    expect(await screen.findByText("Missing access to channel")).toBeTruthy();
  });

  it("loads a preset as the open, unchanged message", async () => {
    const { result } = renderBuilder();

    act(() => result.current.loadPreset(RULES));

    expect(result.current.state.activePreset).toEqual({
      id: 4,
      name: "Rules",
      categoryId: 2,
    });
    expect(result.current.state.embed.description).toBe("Be kind");
    expect(result.current.isDirty).toBe(false);
    expect(await screen.findByText('Loaded "Rules"')).toBeTruthy();
  });

  it("refuses a preset whose message it cannot read", async () => {
    const { result } = renderBuilder();

    act(() =>
      result.current.loadPreset({
        ...RULES,
        name: "Broken",
        kind: "components",
        data: {},
      }),
    );

    expect(result.current.state.activePreset).toBeNull();
    expect(
      await screen.findByText(
        '"Broken" holds a message the builder cannot read',
      ),
    ).toBeTruthy();
  });

  it("counts an edit or a rename of the open preset as unsaved", () => {
    const { result } = renderBuilder();
    act(() => result.current.loadPreset(RULES));

    act(() => result.current.setPresetName("  Rules  "));
    expect(result.current.isDirty).toBe(false);

    act(() => result.current.setPresetName("House rules"));
    expect(result.current.isDirty).toBe(true);

    act(() => {
      result.current.setPresetName("Rules");
      result.current.setEmbed((prev) => ({ ...prev, title: "New rules" }));
    });
    expect(result.current.isDirty).toBe(true);
  });

  it("asks for a name before saving a new preset", async () => {
    const { result, backend } = renderBuilder();
    act(() => result.current.setEmbed({ ...DEFAULT_EMBED, title: "Hello" }));

    await act(async () => {
      await result.current.handleSave({ name: "   " });
    });

    expect(await screen.findByText("Enter a preset name to save")).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.presets.create")).toEqual([]);
  });

  it("creates a new preset and keeps it open", async () => {
    const { result, backend } = renderBuilder({
      "admin.embeds.presets.create": CREATED,
    });
    const embed = { ...DEFAULT_EMBED, title: "Welcome" };
    act(() => result.current.setEmbed(embed));

    await act(async () => {
      await result.current.handleSave({ name: " Welcome ", categoryId: 3 });
    });

    expect(backend.inputsOf("admin.embeds.presets.create")).toEqual([
      { name: "Welcome", categoryId: 3, kind: "embed", embed } satisfies Create,
    ]);
    expect(result.current.state.activePreset).toEqual({
      id: 9,
      name: "Welcome",
      categoryId: 3,
    });
    expect(result.current.isDirty).toBe(false);
    expect(await screen.findByText('Preset "Welcome" created')).toBeTruthy();
  });

  it("saves an open preset with its new name", async () => {
    const { result, backend } = renderBuilder({
      "admin.embeds.presets.update": undefined,
    });
    act(() => result.current.loadPreset(RULES));
    act(() => {
      result.current.setPresetName("House rules");
      result.current.setEmbed((prev) => ({ ...prev, title: "House rules" }));
    });

    await act(async () => {
      await result.current.handleSave();
    });

    expect(backend.inputsOf("admin.embeds.presets.update")).toEqual([
      {
        id: 4,
        name: "House rules",
        payload: payloadOf(result.current.state),
      } satisfies Update,
    ]);
    expect(result.current.state.activePreset?.name).toBe("House rules");
    expect(result.current.isDirty).toBe(false);
    expect(
      await screen.findByText('Preset "House rules" updated'),
    ).toBeTruthy();
  });

  it("keeps the preset name when only the message changed", async () => {
    const { result, backend } = renderBuilder({
      "admin.embeds.presets.update": undefined,
    });
    act(() => result.current.loadPreset(RULES));
    act(() =>
      result.current.setEmbed((prev) => ({ ...prev, description: "Be nice" })),
    );

    await act(async () => {
      await result.current.handleSave();
    });

    const [input] = backend.inputsOf("admin.embeds.presets.update") as Update[];
    expect(input.name).toBeUndefined();
    expect(await screen.findByText('Preset "Rules" updated')).toBeTruthy();
  });

  it("stays unsaved when saving the preset fails", async () => {
    const { result } = renderBuilder({
      "admin.embeds.presets.update": fails(
        "CONFLICT",
        "A preset with that name already exists",
      ),
    });
    act(() => result.current.loadPreset(RULES));
    act(() => result.current.setPresetName("Taken"));

    let saved = true;
    await act(async () => {
      saved = await result.current.handleSave();
    });

    expect(saved).toBe(false);
    expect(result.current.isDirty).toBe(true);
    expect(
      await screen.findByText("A preset with that name already exists"),
    ).toBeTruthy();
  });

  it("wants action buttons saved before they are published", async () => {
    const { result, backend } = renderBuilder();
    act(() =>
      result.current.loadPreset({
        ...RULES,
        data: { title: "Support", actionButtons: [TICKET] },
      }),
    );
    act(() => {
      result.current.setChannelId("123");
      result.current.setEmbed((prev) => ({ ...prev, title: "Support 2" }));
    });

    await act(async () => {
      await result.current.handleSend();
    });

    expect(
      await screen.findByText(
        "Save the preset first: action buttons run what the saved preset holds.",
      ),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.send")).toEqual([]);
  });

  it("updates every linked message and marks the preset saved", async () => {
    const { result, backend } = renderBuilder({
      "admin.embeds.presets.links.updateAll": {
        updated: 3,
        failed: 0,
        errors: [],
      } satisfies RouterOutput["admin"]["embeds"]["presets"]["links"]["updateAll"],
    });
    act(() => result.current.loadPreset(RULES));
    act(() =>
      result.current.setEmbed((prev) => ({ ...prev, title: "Rules v2" })),
    );

    await act(async () => {
      await result.current.handleUpdateAll();
    });

    expect(backend.inputsOf("admin.embeds.presets.links.updateAll")).toEqual([
      { presetId: 4, bot: "main", ...payloadOf(result.current.state) },
    ]);
    expect(result.current.isDirty).toBe(false);
    expect(await screen.findByText("Updated 3 linked messages")).toBeTruthy();
  });

  it("warns when some linked messages could not be updated", async () => {
    const { result } = renderBuilder({
      "admin.embeds.presets.links.updateAll": {
        updated: 2,
        failed: 1,
        errors: [{ linkId: 7, error: "Unknown Message" }],
      },
    });
    act(() => result.current.loadPreset(RULES));

    await act(async () => {
      await result.current.handleUpdateAll();
    });

    expect(await screen.findByText("Updated 2, failed 1")).toBeTruthy();
  });

  it("keeps a draft of the message and drops it once emptied", async () => {
    const { result } = renderBuilder();

    act(() => result.current.setEmbed({ ...DEFAULT_EMBED, title: "Draft" }));
    await waitFor(() => expect(loadDraft()?.embed.title).toBe("Draft"));

    act(() => result.current.reset());
    await waitFor(() => expect(loadDraft()).toBeNull());
  });

  it("restores the draft from the last session", async () => {
    saveDraft({
      ...INITIAL_STATE,
      channelId: "123",
      embed: { ...DEFAULT_EMBED, title: "Unfinished" },
    });

    const { rerender } = renderWith(<></>, { user: ADMIN });
    rerender(<Restored />);

    expect(await screen.findByText("Unfinished in 123")).toBeTruthy();
    expect(
      await screen.findByText("Draft restored from your last session"),
    ).toBeTruthy();
  });

  it("warns that saving an edited draft overwrites newer preset changes", async () => {
    const saved = {
      kind: "embed" as const,
      embed: { ...DEFAULT_EMBED, title: "Rules" },
    };
    saveDraft({
      ...INITIAL_STATE,
      embed: { ...DEFAULT_EMBED, title: "My edit" },
      activePreset: { id: 4, name: "Rules", categoryId: 2 },
      presetName: "Rules",
      savedSnapshot: snapshotOf(saved),
    });
    const { result, backend } = renderBuilder({
      "admin.embeds.presets.get": {
        preset: { ...RULES, data: { title: "Rules v2" } },
      } satisfies RouterOutput["admin"]["embeds"]["presets"]["get"],
    });

    expect(
      await screen.findByText(
        '"Rules" was changed after this draft was made. Saving the draft overwrites those changes.',
      ),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.presets.get")).toEqual([{ id: 4 }]);
    expect(result.current.state.embed.title).toBe("My edit");
    expect(result.current.isDirty).toBe(true);
  });

  it("shows the newer preset when the restored draft had no edits", async () => {
    const saved = {
      kind: "embed" as const,
      embed: { ...DEFAULT_EMBED, title: "Rules" },
    };
    saveDraft({
      ...INITIAL_STATE,
      embed: saved.embed,
      activePreset: { id: 4, name: "Rules", categoryId: 2 },
      presetName: "Rules",
      savedSnapshot: snapshotOf(saved),
    });
    const { result } = renderBuilder({
      "admin.embeds.presets.get": {
        preset: { ...RULES, data: { title: "Rules v2" } },
      },
    });

    await waitFor(() =>
      expect(result.current.state.embed.title).toBe("Rules v2"),
    );
    expect(result.current.isDirty).toBe(false);
  });

  it("keeps the draft as a new message when its preset was deleted", async () => {
    saveDraft({
      ...INITIAL_STATE,
      embed: { ...DEFAULT_EMBED, title: "Orphan" },
      activePreset: { id: 4, name: "Rules", categoryId: 2 },
      presetName: "Rules",
      savedSnapshot: "old",
    });
    const { result } = renderBuilder({
      "admin.embeds.presets.get": fails("NOT_FOUND", "Preset not found"),
    });

    expect(
      await screen.findByText(
        '"Rules" was deleted. The draft is kept as a new message.',
      ),
    ).toBeTruthy();
    expect(result.current.state.activePreset).toBeNull();
    expect(result.current.state.embed.title).toBe("Orphan");
  });
});
