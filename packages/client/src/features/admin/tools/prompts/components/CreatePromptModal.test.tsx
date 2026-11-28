import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CreatePromptModal } from "@/features/admin/tools/prompts/components/CreatePromptModal";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type CreateInput = RouterInput["admin"]["prompts"]["create"];

const CHANNELS: RouterOutput["admin"]["embeds"]["channels"] = [
  {
    category: "community",
    categoryId: "900",
    channels: [{ name: "suggestions", id: "901" }],
  },
  { category: "empty", categoryId: "910", channels: [] },
];

const ROLES: RouterOutput["admin"]["embeds"]["roles"] = [
  { name: "eventPing", id: "801" },
];

const CREATED = {
  prompt: {
    id: 5,
    question: "What next?",
    description: null,
    createdBy: ADMIN.discordId,
    channelId: "901",
    messageId: "1",
    rolePingId: null,
    startsAt: "2026-11-28T00:00:00.000Z",
    endsAt: "2026-11-29T00:00:00.000Z",
    status: "active",
    entryMode: "single",
    maxEntries: null,
    cooldownSeconds: null,
    createdAt: "2026-11-28T00:00:00.000Z",
    updatedAt: "2026-11-28T00:00:00.000Z",
  },
} satisfies RouterOutput["admin"]["prompts"]["create"];

function renderModal(answers: Answers = {}) {
  const onClose = vi.fn();
  const rendered = renderWith(<CreatePromptModal open onClose={onClose} />, {
    user: ADMIN,
    answers: {
      "admin.embeds.channels": CHANNELS,
      "admin.embeds.roles": ROLES,
      ...answers,
    },
  });
  return { ...rendered, onClose };
}

async function pick(
  user: ReturnType<typeof renderModal>["user"],
  field: string | RegExp,
  option: string,
) {
  await user.click(screen.getByRole("combobox", { name: field }));
  await user.click(await screen.findByRole("option", { name: option }));
}

function post() {
  return screen.getByRole("button", { name: "Post to Discord" });
}

describe("CreatePromptModal", () => {
  it("posts a single entry prompt with the defaults", async () => {
    const { user, backend, onClose } = renderModal({
      "admin.prompts.create": CREATED,
    });

    await user.type(screen.getByLabelText("Question"), "  What next?  ");
    await user.click(post());

    expect(await screen.findByText("Prompt posted to Discord")).toBeTruthy();
    expect(backend.inputsOf("admin.prompts.create")).toEqual([
      {
        question: "What next?",
        durationMs: 24 * 60 * 60 * 1000,
        entryMode: "single",
      },
    ] satisfies CreateInput[]);
    expect(onClose).toHaveBeenCalled();
  });

  it("refuses a blank question", async () => {
    const { user, backend } = renderModal();

    await user.type(screen.getByLabelText("Question"), "   ");
    await user.click(post());

    expect(await screen.findByText("Question is required")).toBeTruthy();
    expect(backend.inputsOf("admin.prompts.create")).toEqual([]);
  });

  it("sends the picked channel, role, duration and description", async () => {
    const { user, backend } = renderModal({ "admin.prompts.create": CREATED });

    await user.type(screen.getByLabelText("Question"), "What next?");
    await user.type(screen.getByLabelText(/Description/), " Tell us ");
    await pick(user, "Responses open for", "3 days");
    await pick(user, "Channel", "# Suggestions");
    await pick(user, /Role to ping/, "@ Event Ping");
    await user.click(post());

    await waitFor(() =>
      expect(backend.inputsOf("admin.prompts.create")).toEqual([
        {
          question: "What next?",
          description: "Tell us",
          durationMs: 3 * 24 * 60 * 60 * 1000,
          rolePingId: "801",
          channelId: "901",
          entryMode: "single",
        },
      ] satisfies CreateInput[]),
    );
  });

  it("sends the entry limit and cooldown of a multi entry prompt", async () => {
    const { user, backend } = renderModal({ "admin.prompts.create": CREATED });

    await user.type(screen.getByLabelText("Question"), "Share builds");
    await pick(user, "Entry mode", "Multiple entries");
    expect(
      screen.getByText(
        "Each submission is kept as a separate entry. Earlier entries can't be edited.",
      ),
    ).toBeTruthy();
    await user.type(screen.getByLabelText("Max entries"), "5");
    await pick(user, "Cooldown", "15 minutes");
    await user.click(post());

    await waitFor(() =>
      expect(backend.inputsOf("admin.prompts.create")).toEqual([
        {
          question: "Share builds",
          durationMs: 24 * 60 * 60 * 1000,
          entryMode: "multi",
          maxEntries: 5,
          cooldownSeconds: 15 * 60,
        },
      ] satisfies CreateInput[]),
    );
  });

  it("does not post an entry limit outside the allowed range", async () => {
    const { user, backend } = renderModal();

    await user.type(screen.getByLabelText("Question"), "Share builds");
    await pick(user, "Entry mode", "Multiple entries");
    await user.type(screen.getByLabelText("Max entries"), "1");
    await user.click(post());

    const field = screen.getByLabelText<HTMLInputElement>("Max entries");
    expect(field.validity.valid).toBe(false);
    expect(backend.inputsOf("admin.prompts.create")).toEqual([]);
  });

  it("keeps the form open when posting fails", async () => {
    const { user, onClose } = renderModal({
      "admin.prompts.create": fails(
        "SERVICE_UNAVAILABLE",
        "The Discord bot is offline",
      ),
    });

    await user.type(screen.getByLabelText("Question"), "What next?");
    await user.click(post());

    expect(await screen.findByText("The Discord bot is offline")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Question")).toHaveProperty(
      "value",
      "What next?",
    );
  });
});
