import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminFaq } from "@/features/admin/tools/faq/AdminFaq";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Entries = RouterOutput["admin"]["faq"]["list"];
type Entry = Entries["items"][number];
type ListInput = RouterInput["admin"]["faq"]["list"];

const REGISTER: Entry = {
  id: 4,
  matchMode: "keywords",
  pattern: "register, sign up",
  title: "How to Register",
  response: "Run /register in Discord.",
  enabled: true,
  priority: 10,
  createdAt: "2026-10-01T10:00:00.000Z",
  updatedAt: "2026-10-01T10:00:00.000Z",
};

const MODPACK: Entry = {
  ...REGISTER,
  id: 5,
  matchMode: "regex",
  pattern: "where.*modpack",
  title: "Modpack Download",
  enabled: false,
  priority: 2,
};

function pageOf(items: Entry[]): Entries {
  return {
    items,
    pagination: { page: 0, limit: 10, total: items.length, totalPages: 1 },
  };
}

function renderPage(answers: Answers = {}) {
  return renderWith(<AdminFaq />, {
    user: ADMIN,
    answers: {
      "admin.faq.list": pageOf([REGISTER, MODPACK]),
      "admin.embeds.channels": [],
      "admin.embeds.roles": [],
      ...answers,
    },
  });
}

function rowOf(title: string): HTMLElement {
  const row = screen.getByText(title).closest("tr");
  if (!row) throw new Error(`No row for ${title}`);
  return row;
}

describe("AdminFaq", () => {
  it("lists entries with their mode, priority and state", async () => {
    renderPage();

    await screen.findByText("How to Register");
    const register = within(rowOf("How to Register"));
    expect(register.getByText("#4")).toBeTruthy();
    expect(register.getByText("Keywords")).toBeTruthy();
    expect(register.getByText("10")).toBeTruthy();
    expect(within(rowOf("Modpack Download")).getByText("Regex")).toBeTruthy();
  });

  it("offers to create the first entry when there is none", async () => {
    const { user } = renderPage({ "admin.faq.list": pageOf([]) });

    expect(await screen.findByText("No FAQ entries found")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "Create First Entry" }),
    );

    expect(
      await screen.findByRole("dialog", { name: "Create FAQ Entry" }),
    ).toBeTruthy();
  });

  it("says when the entries cannot be loaded", async () => {
    renderPage({ "admin.faq.list": fails("INTERNAL_SERVER_ERROR", "boom") });

    expect(await screen.findByText(/boom/)).toBeTruthy();
  });

  it("asks for the highest priority first and sorts by a picked column", async () => {
    const { user, backend } = renderPage();
    await screen.findByText("How to Register");

    expect(backend.inputsOf("admin.faq.list")[0]).toEqual({
      orderBy: "priority",
      orderDirection: "desc",
      page: 0,
      limit: 10,
    } satisfies ListInput);
    await user.click(screen.getByRole("button", { name: /Title/ }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.faq.list")).toContainEqual({
        orderBy: "title",
        orderDirection: "desc",
        page: 0,
        limit: 10,
      } satisfies ListInput),
    );
  });

  it("filters by state and title", async () => {
    const { user, backend } = renderPage();
    await screen.findByText("How to Register");

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Disabled" }));
    await user.type(screen.getByPlaceholderText("Search by title..."), " mod ");

    await waitFor(() =>
      expect(backend.inputsOf("admin.faq.list")).toContainEqual({
        orderBy: "priority",
        orderDirection: "desc",
        search: "mod",
        enabled: false,
        page: 0,
        limit: 10,
      } satisfies ListInput),
    );
  });

  it("reposts the welcome message", async () => {
    const { user, backend } = renderPage({
      "admin.faq.repostWelcome": undefined,
    });

    await user.click(screen.getByRole("button", { name: "Repost Welcome" }));

    expect(await screen.findByText("Welcome message reposted")).toBeTruthy();
    expect(backend.routes()).toContain("admin.faq.repostWelcome");
  });

  it("opens an entry for editing with its values", async () => {
    const { user } = renderPage();
    await screen.findByText("How to Register");

    await user.click(
      within(rowOf("Modpack Download")).getByRole("button", { name: "Edit" }),
    );

    const dialog = await screen.findByRole("dialog", {
      name: "Edit FAQ Entry",
    });
    expect(within(dialog).getByLabelText("Title")).toHaveProperty(
      "value",
      "Modpack Download",
    );
    expect(within(dialog).getByLabelText("Pattern (Regex)")).toHaveProperty(
      "value",
      "where.*modpack",
    );
  });

  it("deletes an entry after confirming", async () => {
    const { user, backend } = renderPage({ "admin.faq.delete": undefined });
    await screen.findByText("How to Register");

    await user.click(
      within(rowOf("How to Register")).getByRole("button", { name: "Delete" }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete FAQ Entry",
    });
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("FAQ entry deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.faq.delete")).toEqual([
      { id: 4 },
    ] satisfies RouterInput["admin"]["faq"]["delete"][]);
  });
});
