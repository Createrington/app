import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AutoMessages } from "@/features/admin/tools/auto-messages/AutoMessages";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Configs = RouterOutput["admin"]["autoMessages"]["configs"]["list"];
type Config = Configs[number];
type Detail = RouterOutput["admin"]["autoMessages"]["configs"]["get"];
type Message = Detail["messages"][number];

const CREATED = "2026-11-01T10:00:00.000Z";

const TIPS: Config = {
  id: 1,
  channelId: "901",
  name: "Rails Tips",
  enabled: true,
  intervalMinutes: 90,
  rotationMode: "random",
  currentIndex: 0,
  createdAt: CREATED,
  updatedAt: CREATED,
  messageCount: 2,
};

const RULES: Config = {
  ...TIPS,
  id: 2,
  channelId: "999",
  name: "Rule Reminders",
  enabled: false,
  rotationMode: "sequential",
  messageCount: 1,
};

const CHANNELS: RouterOutput["admin"]["autoMessages"]["channels"] = [
  {
    category: "community",
    categoryId: "900",
    channels: [{ name: "general", id: "901" }],
  },
];

const FIRST: Message = {
  id: 11,
  configId: 1,
  content: "Use a station to stop trains",
  sortOrder: 1,
  enabled: true,
  createdAt: CREATED,
  updatedAt: CREATED,
  followups: [
    {
      id: 31,
      messageId: 11,
      content: "Read the wiki for more",
      delaySeconds: 30,
      sortOrder: 0,
      enabled: false,
      createdAt: CREATED,
      updatedAt: CREATED,
    },
  ],
};

const SECOND: Message = {
  ...FIRST,
  id: 12,
  content: "Signals keep trains apart",
  sortOrder: 2,
  enabled: false,
  followups: [],
};

const DETAIL: Detail = {
  id: 1,
  channelId: "901",
  name: "Rails Tips",
  enabled: true,
  intervalMinutes: 90,
  rotationMode: "random",
  currentIndex: 0,
  createdAt: CREATED,
  updatedAt: CREATED,
  messages: [FIRST, SECOND],
};

function renderPage(answers: Answers = {}) {
  return renderWith(<AutoMessages />, {
    user: ADMIN,
    answers: {
      "admin.autoMessages.configs.list": [TIPS, RULES],
      "admin.autoMessages.channels": CHANNELS,
      "admin.embeds.channels": [],
      "admin.embeds.roles": [],
      ...answers,
    },
  });
}

function rowAround(element: HTMLElement): HTMLElement {
  let current: HTMLElement | null = element;
  while (current && within(current).queryAllByRole("button").length === 0) {
    current = current.parentElement;
  }
  if (!current) throw new Error("No row with buttons");
  return current;
}

function cardOf(name: string): HTMLElement {
  return rowAround(screen.getByRole("heading", { name }));
}

function headerButtons(name: string): HTMLElement[] {
  return within(cardOf(name)).getAllByRole("button");
}

async function expand(user: ReturnType<typeof renderPage>["user"]) {
  await user.click(await screen.findByRole("heading", { name: "Rails Tips" }));
}

describe("AutoMessages", () => {
  it("lists configs with their channel, interval and message count", async () => {
    renderPage();

    await screen.findByRole("heading", { name: "Rails Tips" });
    const tips = within(cardOf("Rails Tips"));
    expect(tips.getByText("#general (community)")).toBeTruthy();
    expect(tips.getByText("Every 90m")).toBeTruthy();
    expect(tips.getByText("random")).toBeTruthy();
    expect(tips.getByText("2 messages")).toBeTruthy();
    const rules = within(cardOf("Rule Reminders"));
    expect(rules.getByText("#999")).toBeTruthy();
    expect(rules.getByText("1 message")).toBeTruthy();
  });

  it("offers to create the first config when there is none", async () => {
    const { user } = renderPage({ "admin.autoMessages.configs.list": [] });

    expect(await screen.findByText("No auto-message configs yet")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Create First Config" }),
    );

    expect(
      await screen.findByRole("dialog", { name: "New Auto-Message Config" }),
    ).toBeTruthy();
  });

  it("offers a retry when the configs cannot be loaded", async () => {
    renderPage({
      "admin.autoMessages.configs.list": fails("INTERNAL_SERVER_ERROR", "boom"),
    });

    expect(
      await screen.findByText("Failed to load the configs: boom"),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
  });

  it("opens a config to show its messages and follow-ups", async () => {
    const { user, backend } = renderPage({
      "admin.autoMessages.configs.get": DETAIL,
    });

    await expand(user);

    expect(
      await screen.findByText("Use a station to stop trains"),
    ).toBeTruthy();
    expect(screen.getByText("Read the wiki for more")).toBeTruthy();
    expect(screen.getByText("+30s:")).toBeTruthy();
    expect(screen.getByText("#2")).toBeTruthy();
    expect(backend.inputsOf("admin.autoMessages.configs.get")).toEqual([
      { id: 1 },
    ] satisfies RouterInput["admin"]["autoMessages"]["configs"]["get"][]);
  });

  it("says when an open config has no message", async () => {
    const { user } = renderPage({
      "admin.autoMessages.configs.get": { ...DETAIL, messages: [] },
    });

    await expand(user);

    expect(
      await screen.findByText("No messages yet — add one to get started"),
    ).toBeTruthy();
  });

  it("says when an open config's messages cannot be loaded", async () => {
    const { user } = renderPage({
      "admin.autoMessages.configs.get": fails("NOT_FOUND", "Config not found"),
    });

    await expand(user);

    expect(
      await screen.findByText("Failed to load the messages: Config not found"),
    ).toBeTruthy();
  });

  it("closes an open config on a second click", async () => {
    const { user } = renderPage({ "admin.autoMessages.configs.get": DETAIL });

    await expand(user);
    await screen.findByText("Use a station to stop trains");
    await user.click(screen.getByRole("heading", { name: "Rails Tips" }));

    expect(screen.queryByText("Use a station to stop trains")).toBeNull();
  });

  it("opens the edit form of a config without expanding it", async () => {
    const { user } = renderPage();
    await screen.findByRole("heading", { name: "Rails Tips" });

    await user.click(headerButtons("Rails Tips")[0]);

    const dialog = await screen.findByRole("dialog", { name: "Edit Config" });
    expect(within(dialog).getByLabelText("Name")).toHaveProperty(
      "value",
      "Rails Tips",
    );
    expect(screen.queryByRole("heading", { name: "Messages" })).toBeNull();
  });

  it("deletes a config after confirming", async () => {
    const { user, backend } = renderPage({
      "admin.autoMessages.configs.delete": undefined,
    });
    await screen.findByRole("heading", { name: "Rails Tips" });

    await user.click(headerButtons("Rule Reminders")[1]);
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Config",
    });
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Config deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.autoMessages.configs.delete")).toEqual([
      { id: 2 },
    ] satisfies RouterInput["admin"]["autoMessages"]["configs"]["delete"][]);
  });

  it("reports a failed delete", async () => {
    const { user } = renderPage({
      "admin.autoMessages.configs.delete": fails("INTERNAL_SERVER_ERROR"),
    });
    await screen.findByRole("heading", { name: "Rails Tips" });

    await user.click(headerButtons("Rule Reminders")[1]);
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Failed to delete config")).toBeTruthy();
  });

  it("deletes a message of an open config", async () => {
    const { user, backend } = renderPage({
      "admin.autoMessages.configs.get": DETAIL,
      "admin.autoMessages.messages.delete": undefined,
    });
    await expand(user);
    const message = rowAround(
      await screen.findByText("Signals keep trains apart"),
    );

    await user.click(within(message).getAllByRole("button")[1]);
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Message",
    });
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Message deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.autoMessages.messages.delete")).toEqual([
      { id: 12 },
    ]);
  });

  it("adds a message to the open config", async () => {
    const { user } = renderPage({ "admin.autoMessages.configs.get": DETAIL });
    await expand(user);

    await user.click(
      await screen.findByRole("button", { name: "Add Message" }),
    );

    expect(
      await screen.findByRole("dialog", { name: "Add Message" }),
    ).toBeTruthy();
  });

  it.fails("names the edit and delete buttons of a config", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Rails Tips" });

    expect(
      within(cardOf("Rails Tips")).getByRole("button", { name: /edit/i }),
    ).toBeTruthy();
    expect(
      within(cardOf("Rails Tips")).getByRole("button", { name: /delete/i }),
    ).toBeTruthy();
  });
});
