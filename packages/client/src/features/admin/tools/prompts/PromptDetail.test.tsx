import { screen, within } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { PromptDetail } from "@/features/admin/tools/prompts/PromptDetail";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answer, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Detail = RouterOutput["admin"]["prompts"]["get"];
type Response = Detail["responses"][number];

const PROMPT: Detail["prompt"] = {
  id: 3,
  question: "Share your best build",
  description: "Screenshots welcome",
  createdBy: ADMIN.discordId,
  channelId: "901",
  messageId: "1",
  rolePingId: null,
  startsAt: "2026-11-20T10:00:00.000Z",
  endsAt: "2026-12-20T10:00:00.000Z",
  status: "active",
  entryMode: "multi",
  maxEntries: 3,
  cooldownSeconds: 3600,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

const SUBMITTED = "2026-11-21T10:00:00.000Z";

const SECOND: Response = {
  id: 21,
  promptId: 3,
  discordId: "100000000000000001",
  entryNumber: 2,
  minecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  responseText: "A windmill",
  submittedAt: SUBMITTED,
  updatedAt: SUBMITTED,
  minecraftUsername: "Steve",
};

const FIRST: Response = {
  ...SECOND,
  id: 20,
  entryNumber: 1,
  responseText: "A train station",
};

const STRANGER: Response = {
  ...SECOND,
  id: 22,
  discordId: "100000000000000077",
  entryNumber: 1,
  minecraftUuid: null,
  minecraftUsername: null,
  responseText: "A castle",
  updatedAt: "2026-11-22T10:00:00.000Z",
};

const DETAIL: Detail = {
  prompt: PROMPT,
  responses: [SECOND, STRANGER, FIRST],
  creator: { minecraftUsername: "Alex" },
};

function Where() {
  return <p>At {useLocation().pathname}</p>;
}

function renderDetail(get: Answer, answers: Answers = {}, id = "3") {
  return renderWith(
    <Routes>
      <Route path="/admin/tools/prompts/:id" element={<PromptDetail />} />
      <Route path="*" element={<Where />} />
    </Routes>,
    {
      user: ADMIN,
      path: `/admin/tools/prompts/${id}`,
      answers: { "admin.prompts.get": get, ...answers },
    },
  );
}

describe("PromptDetail", () => {
  it("describes the prompt, its rules and who answered", async () => {
    renderDetail(DETAIL);

    expect(
      await screen.findByRole("heading", { name: "Share your best build" }),
    ).toBeTruthy();
    expect(screen.getByText("Multiple entries")).toBeTruthy();
    expect(screen.getByText(/3 entries from 2 players/)).toBeTruthy();
    expect(screen.getByText("Alex")).toBeTruthy();
    expect(
      screen.getByText("Up to 3 entries per player • 1 hour between entries"),
    ).toBeTruthy();
  });

  it("groups a player's entries in entry order", async () => {
    renderDetail(DETAIL);

    await screen.findByText("Steve");
    const steve = screen.getByText("Steve").closest("li") as HTMLElement;
    expect(within(steve).getByText("2 entries")).toBeTruthy();
    const entries = within(steve)
      .getAllByText(/^Entry #/)
      .map((entry) => entry.textContent?.split(" • ")[0]);
    expect(entries).toEqual(["Entry #1", "Entry #2"]);
    expect(within(steve).getByText("A train station")).toBeTruthy();
  });

  it("names an unlinked responder by Discord id and marks an edited answer", async () => {
    renderDetail(DETAIL);

    expect(
      await screen.findByText("Discord user 100000000000000077"),
    ).toBeTruthy();
    expect(screen.getByText("(no linked Minecraft account)")).toBeTruthy();
    expect(screen.getByText(/^edited /)).toBeTruthy();
  });

  it("says when nobody has answered yet", async () => {
    renderDetail({ ...DETAIL, responses: [], creator: null });

    expect(await screen.findByText("No responses yet.")).toBeTruthy();
    expect(screen.getByText(`Discord user ${ADMIN.discordId}`)).toBeTruthy();
  });

  it("says when the prompt does not exist", async () => {
    renderDetail(fails("NOT_FOUND", "Prompt not found"));

    expect(await screen.findByText("Prompt not found.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to list" })).toBeTruthy();
  });

  it("offers a retry on any other failure", async () => {
    renderDetail(fails("INTERNAL_SERVER_ERROR", "boom"));

    expect(await screen.findByText("boom")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
  });

  it("says the id is invalid without asking the server", async () => {
    const { backend } = renderDetail(DETAIL, {}, "abc");

    expect(await screen.findByText("Invalid prompt id.")).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });

  it("closes an active prompt", async () => {
    const { user, backend } = renderDetail(DETAIL, {
      "admin.prompts.close": undefined,
    });

    await user.click(await screen.findByRole("button", { name: "Close now" }));

    expect(await screen.findByText("Prompt closed")).toBeTruthy();
    expect(backend.inputsOf("admin.prompts.close")).toEqual([
      { id: 3 },
    ] satisfies RouterInput["admin"]["prompts"]["close"][]);
  });

  it("offers no close on a closed prompt", async () => {
    renderDetail({
      ...DETAIL,
      prompt: { ...PROMPT, status: "closed", entryMode: "single" },
    });

    expect(await screen.findByText("Closed")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Close now" })).toBeNull();
    expect(screen.getByText(/3 responses/)).toBeTruthy();
  });

  it("goes back to the list after deleting the prompt", async () => {
    const { user, backend } = renderDetail(DETAIL, {
      "admin.prompts.delete": undefined,
    });

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("At /admin/tools/prompts")).toBeTruthy();
    expect(backend.inputsOf("admin.prompts.delete")).toEqual([{ id: 3 }]);
  });
});
