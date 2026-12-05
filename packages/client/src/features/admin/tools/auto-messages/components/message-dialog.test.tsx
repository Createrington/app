import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MessageDialog } from "@/features/admin/tools/auto-messages/components/message-dialog";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Message =
  RouterOutput["admin"]["autoMessages"]["configs"]["get"]["messages"][number];

const CREATED = "2026-11-01T10:00:00.000Z";

const MESSAGE: Message = {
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
      content: "Read the wiki",
      delaySeconds: 30,
      sortOrder: 0,
      enabled: true,
      createdAt: CREATED,
      updatedAt: CREATED,
    },
  ],
};

const SAVED = {
  id: 11,
  configId: 1,
  content: "Hi",
  sortOrder: 1,
  enabled: true,
  createdAt: CREATED,
  updatedAt: CREATED,
};

function renderDialog(message: Message | null, answers: Answers = {}) {
  const onClose = vi.fn();
  const rendered = renderWith(
    <MessageDialog open onClose={onClose} configId={1} message={message} />,
    {
      user: ADMIN,
      answers: {
        "admin.embeds.channels": [],
        "admin.embeds.roles": [],
        ...answers,
      },
    },
  );
  return { ...rendered, onClose };
}

function followupFields(): HTMLElement[] {
  return screen.getAllByPlaceholderText("Follow-up message content...");
}

function delayFields(): HTMLElement[] {
  return screen.getAllByRole("spinbutton");
}

describe("MessageDialog", () => {
  it("adds a message with a follow-up", async () => {
    const { user, backend, onClose } = renderDialog(null, {
      "admin.autoMessages.messages.create": SAVED,
    });

    await user.type(screen.getByLabelText("Message"), "  Hi  ");
    await user.click(screen.getByRole("button", { name: "Add follow-up" }));
    expect(
      screen.getByText("Follow-up #1 · sent 5s after previous"),
    ).toBeTruthy();
    await user.type(followupFields()[0], " Later ");
    await user.clear(delayFields()[0]);
    await user.type(delayFields()[0], "20");
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Message added")).toBeTruthy();
    expect(backend.inputsOf("admin.autoMessages.messages.create")).toEqual([
      {
        configId: 1,
        content: "Hi",
        enabled: true,
        followups: [{ content: "Later", delaySeconds: 20, enabled: true }],
      },
    ] satisfies RouterInput["admin"]["autoMessages"]["messages"]["create"][]);
    expect(onClose).toHaveBeenCalled();
  });

  it("asks for the message content", async () => {
    const { user, backend } = renderDialog(null);

    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Message content is required")).toBeTruthy();
    expect(backend.inputsOf("admin.autoMessages.messages.create")).toEqual([]);
  });

  it("names the follow-up that has no content", async () => {
    const { user } = renderDialog(null);

    await user.type(screen.getByLabelText("Message"), "Hi");
    await user.click(screen.getByRole("button", { name: "Add follow-up" }));
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(
      await screen.findByText("Follow-up #1 content is required"),
    ).toBeTruthy();
  });

  it("stops adding follow-ups at five", async () => {
    const { user } = renderDialog(null);
    const add = screen.getByRole("button", { name: "Add follow-up" });

    for (let i = 0; i < 5; i += 1) await user.click(add);

    expect(followupFields()).toHaveLength(5);
    expect(add).toHaveProperty("disabled", true);
  });

  it("edits a message, dropping a removed follow-up", async () => {
    const { user, backend } = renderDialog(MESSAGE, {
      "admin.autoMessages.messages.update": SAVED,
    });

    expect(followupFields()[0]).toHaveProperty("value", "Read the wiki");
    await user.click(screen.getByRole("button", { name: "Remove" }));
    await user.click(screen.getAllByRole("checkbox", { name: "Enabled" })[0]);
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Message updated")).toBeTruthy();
    expect(backend.inputsOf("admin.autoMessages.messages.update")).toEqual([
      {
        id: 11,
        content: "Use a station to stop trains",
        enabled: false,
        followups: [],
      },
    ] satisfies RouterInput["admin"]["autoMessages"]["messages"]["update"][]);
  });

  it("stays open when the save fails", async () => {
    const { user, onClose } = renderDialog(MESSAGE, {
      "admin.autoMessages.messages.update": fails(
        "NOT_FOUND",
        "Message not found",
      ),
    });

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Message not found")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
