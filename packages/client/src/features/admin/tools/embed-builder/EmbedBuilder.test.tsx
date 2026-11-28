import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  INSERT_COMPONENTS_EVENT,
  PENDING_EMBED_KEY,
} from "@/features/admin-chat/actions";
import {
  queryClient,
  trpc,
  type RouterInput,
  type RouterOutput,
} from "@/lib/trpc";
import { EmbedBuilder } from "@/features/admin/tools/embed-builder/EmbedBuilder";
import type { PresetRow } from "@/features/admin/tools/embed-builder/preset-row";
import { ADMIN, renderWith } from "@/test/render";

type ListInput = RouterInput["admin"]["embeds"]["presets"]["list"];
type PresetList = RouterOutput["admin"]["embeds"]["presets"]["list"];
type Send = RouterInput["admin"]["embeds"]["send"];
type Create = RouterInput["admin"]["embeds"]["presets"]["create"];

const LOOSE: PresetRow = {
  id: 5,
  name: "Loose",
  kind: "embed",
  data: { title: "Loose title" },
  createdBy: "Alex",
  categoryId: null,
  createdAt: "2026-11-01T10:00:00.000Z",
  updatedAt: "2026-11-02T10:00:00.000Z",
};

const CATEGORIES: RouterOutput["admin"]["embeds"]["presets"]["categories"]["list"] =
  [
    {
      id: 2,
      name: "Info",
      sortOrder: 0,
      presetCount: 0,
      createdAt: "2026-10-01T10:00:00.000Z",
      updatedAt: "2026-10-01T10:00:00.000Z",
    },
  ];

const CHANNELS: RouterOutput["admin"]["embeds"]["channels"] = [
  {
    category: "information",
    categoryId: "cat1",
    channels: [{ name: "announcements", id: "c1" }],
  },
];

const ROLES: RouterOutput["admin"]["embeds"]["roles"] = [
  { name: "member", id: "r1" },
];

const COLORS: RouterOutput["admin"]["embeds"]["colors"] = [
  { name: "red", value: 0xff0000, hex: "#ff0000" },
];

function page(items: PresetRow[]): PresetList {
  return {
    items,
    pagination: { page: 1, limit: 50, total: items.length, totalPages: 1 },
  };
}

function presetsFor(input: ListInput | undefined): PresetList {
  return input?.categoryId === "uncategorized" ? page([LOOSE]) : page([]);
}

function seedLookups() {
  queryClient.setQueryData(
    trpc.admin.embeds.presets.categories.list.queryKey(),
    CATEGORIES,
  );
  queryClient.setQueryData(trpc.admin.embeds.channels.queryKey(), CHANNELS);
  queryClient.setQueryData(trpc.admin.embeds.roles.queryKey(), ROLES);
  queryClient.setQueryData(trpc.admin.embeds.colors.queryKey(), COLORS);
}

function renderBuilder(answers = {}) {
  seedLookups();
  const rendered = renderWith(<></>, {
    answers: {
      "admin.embeds.presets.list": presetsFor,
      "admin.embeds.presets.categories.list": CATEGORIES,
      "admin.embeds.channels": CHANNELS,
      "admin.embeds.roles": ROLES,
      ...answers,
    },
    user: ADMIN,
  });
  rendered.rerender(<EmbedBuilder />);
  return rendered;
}

async function typeTitle(
  user: ReturnType<typeof renderBuilder>["user"],
  title: string,
) {
  await user.type(await screen.findByPlaceholderText("Embed title"), title);
}

beforeEach(() => {
  sessionStorage.clear();
});

describe("EmbedBuilder", () => {
  it("keeps saving and sending off until the message has content", async () => {
    const { user } = renderBuilder();

    const save = await screen.findByRole("button", { name: "Save as new" });
    const send = screen.getByRole("button", { name: "Send" });
    expect(save).toHaveProperty("disabled", true);
    expect(send).toHaveProperty("disabled", true);

    await typeTitle(user, "Hello");

    expect(save).toHaveProperty("disabled", false);
    expect(send).toHaveProperty("disabled", false);
    expect(screen.getAllByText("Hello").length).toBeGreaterThan(0);
  });

  it("sends the embed to the channel picked in the send dialog", async () => {
    const { user, backend } = renderBuilder({
      "admin.embeds.send": { messageId: "m1" },
    });
    await typeTitle(user, "Hello");

    await user.click(screen.getByRole("button", { name: "Send" }));
    const dialog = await screen.findByRole("dialog", { name: "Send embed" });
    const sendHere = within(dialog).getByRole("button", { name: "Send" });
    expect(sendHere).toHaveProperty("disabled", true);
    await user.click(within(dialog).getByRole("combobox"));
    await user.click(
      await screen.findByRole("option", { name: "# Announcements" }),
    );
    await user.click(sendHere);

    expect(await screen.findByText("Embed sent (m1)")).toBeTruthy();
    const [input] = backend.inputsOf("admin.embeds.send") as Send[];
    expect(input).toMatchObject({
      channelId: "c1",
      bot: "main",
      kind: "embed",
      embed: { title: "Hello" },
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("saves a new preset into a category created on the spot", async () => {
    const { user, backend } = renderBuilder({
      "admin.embeds.presets.links.list": { links: [] },
      "admin.embeds.presets.categories.create": { id: 6, name: "Events" },
      "admin.embeds.presets.create": {
        id: 9,
        name: "Welcome",
        kind: "embed",
        categoryId: 6,
      } satisfies RouterOutput["admin"]["embeds"]["presets"]["create"],
    });
    await typeTitle(user, "Hello");

    await user.click(screen.getByRole("button", { name: "Save as new" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Save as new preset",
    });
    const confirm = within(dialog).getByRole("button", { name: "Save preset" });
    expect(confirm).toHaveProperty("disabled", true);
    await user.type(
      within(dialog).getByRole("textbox", { name: "Preset name" }),
      "Welcome",
    );
    await user.click(
      within(dialog).getByRole("combobox", { name: "Category" }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Create new category…" }),
    );
    expect(confirm).toHaveProperty("disabled", true);
    await user.type(
      within(dialog).getByPlaceholderText("New category name"),
      "Events",
    );
    await user.click(confirm);

    expect(await screen.findByText('Preset "Welcome" created')).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.presets.categories.create")).toEqual([
      { name: "Events" },
    ]);
    const [input] = backend.inputsOf("admin.embeds.presets.create") as Create[];
    expect(input).toMatchObject({
      name: "Welcome",
      categoryId: 6,
      kind: "embed",
      embed: { title: "Hello" },
    });
    expect(await screen.findByRole("button", { name: "Save" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("files a new preset under an existing category", async () => {
    const { user, backend } = renderBuilder({
      "admin.embeds.presets.links.list": { links: [] },
      "admin.embeds.presets.create": {
        id: 9,
        name: "Welcome",
        kind: "embed",
        categoryId: 2,
      },
    });
    await typeTitle(user, "Hello");

    await user.click(screen.getByRole("button", { name: "Save as new" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByRole("textbox", { name: "Preset name" }),
      "Welcome",
    );
    await user.click(
      within(dialog).getByRole("combobox", { name: "Category" }),
    );
    await user.click(await screen.findByRole("option", { name: "Info" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Save preset" }),
    );

    await screen.findByText('Preset "Welcome" created');
    expect(backend.inputsOf("admin.embeds.presets.categories.create")).toEqual(
      [],
    );
    const [input] = backend.inputsOf("admin.embeds.presets.create") as Create[];
    expect(input.categoryId).toBe(2);
  });

  it("loads a preset, locks the mode and saves edits back to it", async () => {
    const { user, backend } = renderBuilder({
      "admin.embeds.presets.links.list": { links: [] },
      "admin.embeds.presets.update": undefined,
    });

    await user.click(
      (await screen.findAllByRole("button", { name: /^Uncategorized/ }))[0],
    );
    await user.click(
      (await screen.findAllByRole("button", { name: "Loose by Alex" }))[0],
    );

    expect(await screen.findByText('Loaded "Loose"')).toBeTruthy();
    expect(screen.getByPlaceholderText("Embed title")).toHaveProperty(
      "value",
      "Loose title",
    );
    expect(screen.getByRole("tab", { name: "Components V2" })).toHaveProperty(
      "disabled",
      true,
    );
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toHaveProperty("disabled", true);

    await user.type(screen.getByPlaceholderText("Embed title"), "!");
    expect(screen.getByTitle("Unsaved changes")).toBeTruthy();
    await user.click(save);

    expect(await screen.findByText('Preset "Loose" updated')).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.presets.update")).toMatchObject([
      { id: 5, payload: { kind: "embed", embed: { title: "Loose title!" } } },
    ]);
    await waitFor(() => expect(save).toHaveProperty("disabled", true));
  });

  it("offers to update every linked message of the open preset", async () => {
    const { user, backend } = renderBuilder({
      "admin.embeds.presets.links.list": {
        links: [
          {
            id: 1,
            presetId: 5,
            channelId: "c1",
            messageId: "900000000000000001",
            createdAt: "2026-11-01T10:00:00.000Z",
          },
        ],
      } satisfies RouterOutput["admin"]["embeds"]["presets"]["links"]["list"],
      "admin.embeds.presets.links.updateAll": {
        updated: 1,
        failed: 0,
        errors: [],
      },
    });
    await user.click(
      (await screen.findAllByRole("button", { name: /^Uncategorized/ }))[0],
    );
    await user.click(
      (await screen.findAllByRole("button", { name: "Loose by Alex" }))[0],
    );
    expect(await screen.findByText("Linked Messages (1)")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Send" }));
    const dialog = await screen.findByRole("dialog", { name: "Send embed" });
    await user.click(
      await within(dialog).findByRole("button", { name: "Update All Linked" }),
    );

    expect(await screen.findByText("Updated 1 linked message")).toBeTruthy();
    expect(
      backend.inputsOf("admin.embeds.presets.links.updateAll"),
    ).toMatchObject([{ presetId: 5, bot: "main", kind: "embed" }]);
  });

  it("sends without linking when the admin unticks the link box", async () => {
    const { user, backend } = renderBuilder({
      "admin.embeds.presets.links.list": { links: [] },
      "admin.embeds.send": { messageId: "m2" },
    });
    await user.click(
      (await screen.findAllByRole("button", { name: /^Uncategorized/ }))[0],
    );
    await user.click(
      (await screen.findAllByRole("button", { name: "Loose by Alex" }))[0],
    );
    await screen.findByText('Loaded "Loose"');

    await user.click(screen.getByRole("button", { name: "Send" }));
    const dialog = await screen.findByRole("dialog", { name: "Send embed" });
    await user.click(within(dialog).getByRole("combobox"));
    await user.click(
      await screen.findByRole("option", { name: "# Announcements" }),
    );
    await user.click(
      within(dialog).getByRole("checkbox", {
        name: "Link message to preset (for future updates)",
      }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Send" }));

    await screen.findByText("Embed sent (m2)");
    const [input] = backend.inputsOf("admin.embeds.send") as Send[];
    expect(input.presetId).toBeUndefined();
  });

  it("imports a components message from the clipboard", async () => {
    const { user } = renderBuilder();
    await screen.findByPlaceholderText("Embed title");
    await navigator.clipboard.writeText(
      JSON.stringify({ components: [{ type: "text", content: "From JSON" }] }),
    );

    await user.click(
      screen.getByRole("button", { name: "Import from clipboard" }),
    );

    expect(
      await screen.findByText("Components imported from clipboard"),
    ).toBeTruthy();
    expect(screen.getByText("Components V2 message")).toBeTruthy();
    expect(screen.getAllByText("From JSON").length).toBeGreaterThan(0);
  });

  it("asks before an import replaces a message that is not saved", async () => {
    const { user } = renderBuilder();
    await typeTitle(user, "Mine");
    await navigator.clipboard.writeText(JSON.stringify({ title: "Theirs" }));

    await user.click(
      screen.getByRole("button", { name: "Import from clipboard" }),
    );
    expect(await screen.findByText("Unsaved changes")).toBeTruthy();
    expect(screen.getByPlaceholderText("Embed title")).toHaveProperty(
      "value",
      "Mine",
    );
    await user.click(screen.getByRole("button", { name: "Discard changes" }));

    expect(
      await screen.findByText("Embed imported from clipboard"),
    ).toBeTruthy();
    expect(screen.getByPlaceholderText("Embed title")).toHaveProperty(
      "value",
      "Theirs",
    );
  });

  it("refuses clipboard text that is not JSON", async () => {
    const { user } = renderBuilder();
    await screen.findByPlaceholderText("Embed title");
    await navigator.clipboard.writeText("hello there");

    await user.click(
      screen.getByRole("button", { name: "Import from clipboard" }),
    );

    expect(
      await screen.findByText("Clipboard doesn't contain valid JSON"),
    ).toBeTruthy();
  });

  it("refuses JSON that is not a message", async () => {
    const { user } = renderBuilder();
    await screen.findByPlaceholderText("Embed title");
    await navigator.clipboard.writeText(JSON.stringify({ hello: "there" }));

    await user.click(
      screen.getByRole("button", { name: "Import from clipboard" }),
    );

    expect(
      await screen.findByText(
        "Clipboard isn't a valid embed or components message. Copy one exported from this tool.",
      ),
    ).toBeTruthy();
  });

  it("copies the embed as JSON", async () => {
    const { user } = renderBuilder();
    await typeTitle(user, "Hello");

    await user.click(screen.getByRole("button", { name: "Copy as JSON" }));

    expect(await screen.findByText("Copied to clipboard")).toBeTruthy();
    const copied = JSON.parse(await navigator.clipboard.readText()) as {
      title: string;
    };
    expect(copied.title).toBe("Hello");
  });

  it("adds a field from the preview and opens it in the form", async () => {
    const { user } = renderBuilder();
    await screen.findByPlaceholderText("Embed title");

    await user.click(screen.getByRole("button", { name: "+ add field" }));

    const name = await screen.findByPlaceholderText("Field 1 name");
    expect(document.activeElement).toBe(name);
    expect(screen.getByRole("button", { name: "Fields1" })).toBeTruthy();
  });

  it("inserts an embed the assistant left for the builder", async () => {
    sessionStorage.setItem(
      PENDING_EMBED_KEY,
      JSON.stringify({ title: "From the assistant" }),
    );

    renderBuilder();

    expect(
      await screen.findByText("Embed inserted from Createrington Assistant"),
    ).toBeTruthy();
    expect(screen.getByPlaceholderText("Embed title")).toHaveProperty(
      "value",
      "From the assistant",
    );
    expect(sessionStorage.getItem(PENDING_EMBED_KEY)).toBeNull();
  });

  it("says so when the assistant left something that is not an embed", async () => {
    sessionStorage.setItem(PENDING_EMBED_KEY, "not json");

    renderBuilder();

    expect(
      await screen.findByText("Assistant sent an invalid embed payload"),
    ).toBeTruthy();
  });

  it("inserts components the assistant sends while the builder is open", async () => {
    renderBuilder();
    await screen.findByPlaceholderText("Embed title");

    window.dispatchEvent(
      new CustomEvent(INSERT_COMPONENTS_EVENT, {
        detail: [{ type: "text", content: "Live from chat" }],
      }),
    );

    expect(
      await screen.findByText(
        "Components inserted from Createrington Assistant",
      ),
    ).toBeTruthy();
    expect(screen.getAllByText("Live from chat").length).toBeGreaterThan(0);
  });
});
