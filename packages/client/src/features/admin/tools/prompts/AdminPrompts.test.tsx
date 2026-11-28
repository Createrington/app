import { screen, waitFor, within } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { AdminPrompts } from "@/features/admin/tools/prompts/AdminPrompts";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Prompts = RouterOutput["admin"]["prompts"]["list"];
type Prompt = Prompts["items"][number];
type ListInput = RouterInput["admin"]["prompts"]["list"];

const HOUR_MS = 3_600_000;

const ACTIVE: Prompt = {
  id: 1,
  question: "What should we build next?",
  description: "Think big",
  createdBy: ADMIN.discordId,
  channelId: "901",
  messageId: "1",
  rolePingId: null,
  startsAt: new Date(Date.now() - HOUR_MS).toISOString(),
  endsAt: new Date(Date.now() + 5 * HOUR_MS).toISOString(),
  status: "active",
  entryMode: "multi",
  maxEntries: null,
  cooldownSeconds: null,
  createdAt: new Date(Date.now() - HOUR_MS).toISOString(),
  updatedAt: new Date(Date.now() - HOUR_MS).toISOString(),
  responseCount: 7,
  responderCount: 3,
};

const CLOSED: Prompt = {
  ...ACTIVE,
  id: 2,
  question: "Favourite biome?",
  description: null,
  status: "closed",
  entryMode: "single",
  endsAt: new Date(Date.now() - HOUR_MS).toISOString(),
  responseCount: 4,
  responderCount: 4,
};

function pageOf(items: Prompt[]): Prompts {
  return {
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
  };
}

function Where() {
  return <p>At {useLocation().pathname}</p>;
}

function renderPage(answers: Answers = {}) {
  return renderWith(
    <>
      <AdminPrompts />
      <Where />
    </>,
    {
      user: ADMIN,
      path: "/admin/tools/prompts",
      answers: {
        "admin.prompts.list": pageOf([ACTIVE, CLOSED]),
        "admin.embeds.channels": [],
        "admin.embeds.roles": [],
        ...answers,
      },
    },
  );
}

function rowOf(question: string): HTMLElement {
  const row = screen.getByText(question).closest("tr");
  if (!row) throw new Error(`No row for ${question}`);
  return row;
}

describe("AdminPrompts", () => {
  it("lists prompts with their state, mode and entries", async () => {
    renderPage();

    await screen.findByText("What should we build next?");
    const active = within(rowOf("What should we build next?"));
    expect(active.getByText("Active")).toBeTruthy();
    expect(active.getByText("Multi")).toBeTruthy();
    expect(active.getByText("from 3")).toBeTruthy();
    expect(active.getByText("in 5h")).toBeTruthy();
    const closed = within(rowOf("Favourite biome?"));
    expect(closed.getByText("Closed")).toBeTruthy();
    expect(closed.getByText("Single")).toBeTruthy();
  });

  it("says when there is no prompt yet", async () => {
    renderPage({ "admin.prompts.list": pageOf([]) });

    expect(await screen.findByText("No prompts yet.")).toBeTruthy();
  });

  it("says when the prompts cannot be loaded", async () => {
    renderPage({
      "admin.prompts.list": fails("INTERNAL_SERVER_ERROR", "boom"),
    });

    expect(await screen.findByText(/boom/)).toBeTruthy();
  });

  it("filters by status", async () => {
    const { user, backend } = renderPage();
    await screen.findByText("Favourite biome?");

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Closed" }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.prompts.list")).toContainEqual({
        status: "closed",
        page: 0,
        limit: 20,
      } satisfies ListInput),
    );
  });

  it("opens a prompt from its row", async () => {
    const { user } = renderPage();

    await user.click(await screen.findByText("Favourite biome?"));

    expect(screen.getByText("At /admin/tools/prompts/2")).toBeTruthy();
  });

  it("deletes a prompt after confirming", async () => {
    const { user, backend } = renderPage({
      "admin.prompts.delete": undefined,
    });
    await screen.findByText("Favourite biome?");

    await user.click(
      within(rowOf("Favourite biome?")).getByRole("button", { name: "Delete" }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Prompt",
    });
    expect(within(dialog).getByText("4")).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Prompt deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.prompts.delete")).toEqual([
      { id: 2 },
    ] satisfies RouterInput["admin"]["prompts"]["delete"][]);
    expect(screen.getByText("At /admin/tools/prompts")).toBeTruthy();
  });

  it("warns that an active prompt is still taking responses", async () => {
    const { user } = renderPage();
    await screen.findByText("What should we build next?");

    await user.click(
      within(rowOf("What should we build next?")).getByRole("button", {
        name: "Delete",
      }),
    );

    expect(
      await screen.findByText(/This prompt is still accepting responses/),
    ).toBeTruthy();
  });

  it("opens the new prompt form", async () => {
    const { user } = renderPage();
    await screen.findByText("Favourite biome?");

    await user.click(screen.getByRole("button", { name: "New Prompt" }));

    expect(
      await screen.findByRole("dialog", { name: "New Player Prompt" }),
    ).toBeTruthy();
  });
});
