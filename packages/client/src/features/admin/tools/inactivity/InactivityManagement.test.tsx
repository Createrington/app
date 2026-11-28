import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InactivityManagement } from "@/features/admin/tools/inactivity/InactivityManagement";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Warnings = RouterOutput["admin"]["inactivity"]["list"];
type Warning = Warnings["items"][number];
type Capabilities = RouterOutput["admin"]["inactivity"]["capabilities"];
type ListInput = RouterInput["admin"]["inactivity"]["list"];

const DAY_MS = 86_400_000;

function daysAgo(days: number): string {
  return new Date(Date.now() - days * DAY_MS).toISOString();
}

const ACTIVE: Warning = {
  id: 11,
  playerMinecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  warnedAt: daysAgo(4.5),
  warningMessageId: null,
  resolvedAt: null,
  removedAt: null,
  minecraftUsername: "Steve",
  discordId: "100000000000000001",
  lastSeen: daysAgo(70),
};

const OVERDUE: Warning = {
  ...ACTIVE,
  id: 12,
  playerMinecraftUuid: "ec561538-f3fd-461d-aff5-086b22154bce",
  warnedAt: daysAgo(17.5),
  minecraftUsername: "Alex",
};

const DELETED: Warning = {
  ...ACTIVE,
  id: 13,
  playerMinecraftUuid: null,
  minecraftUsername: null,
  removedAt: daysAgo(1),
  lastSeen: null,
};

const PRODUCTION: Capabilities = {
  canMutate: true,
  graceDays: 10,
  retentionDays: 45,
};

const STATS: RouterOutput["admin"]["inactivity"]["stats"] = {
  active: 5,
  expired: 2,
  resolvedInRetention: 7,
  removedInRetention: 1,
};

const EMPTY_PAGE = {
  items: [],
  pagination: { page: 0, limit: 20, total: 0, totalPages: 0 },
};

function warningsOf(items: Warning[]): Warnings {
  return {
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
  };
}

function renderPage(answers: Answers = {}) {
  return renderWith(<InactivityManagement />, {
    user: ADMIN,
    answers: {
      "admin.inactivity.capabilities": PRODUCTION,
      "admin.inactivity.stats": STATS,
      "admin.inactivity.list": warningsOf([ACTIVE, OVERDUE, DELETED]),
      "admin.inactivity.exemptions.list": EMPTY_PAGE,
      "admin.inactivity.ghosts.capabilities": {
        canMutate: true,
        lastRefreshedAt: null,
      },
      "admin.inactivity.ghosts.list": { ...EMPTY_PAGE, lastRefreshedAt: null },
      "admin.inactivity.unlinked.list": {
        ...EMPTY_PAGE,
        lastRefreshedAt: null,
      },
      ...answers,
    },
  });
}

function rowOf(name: string): HTMLElement {
  const row = screen.getByText(name).closest("tr");
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("InactivityManagement", () => {
  it("shows the totals in the configured windows", async () => {
    renderPage();

    expect(await screen.findByText("In 10-day grace period")).toBeTruthy();
    expect(screen.getByText("Resolved (45d)")).toBeTruthy();
    expect(screen.getByText("Removed (45d)")).toBeTruthy();
    expect(screen.getByText("7")).toBeTruthy();
  });

  it("offers a retry when the totals cannot be loaded", async () => {
    renderPage({
      "admin.inactivity.stats": fails("INTERNAL_SERVER_ERROR", "boom"),
    });

    expect(
      await screen.findByText("Failed to load the inactivity totals: boom"),
    ).toBeTruthy();
  });

  it("shows how long each warning has left or how overdue it is", async () => {
    renderPage();

    await screen.findByText("Steve");
    expect(within(rowOf("Steve")).getByText("Active")).toBeTruthy();
    expect(within(rowOf("Steve")).getByText(/^6d/)).toBeTruthy();
    expect(within(rowOf("Alex")).getByText("Overdue")).toBeTruthy();
    expect(within(rowOf("Alex")).getByText("7d overdue")).toBeTruthy();
    expect(within(rowOf("(deleted)")).getByText("Removed")).toBeTruthy();
  });

  it("only acts on open warnings", async () => {
    renderPage();

    await screen.findByText("Steve");
    expect(
      within(rowOf("Steve")).getByRole("button", { name: "Resolve" }),
    ).toHaveProperty("disabled", false);
    expect(
      within(rowOf("(deleted)")).getByRole("button", { name: "Resolve" }),
    ).toHaveProperty("disabled", true);
  });

  it("says when no warning matches", async () => {
    renderPage({ "admin.inactivity.list": EMPTY_PAGE });

    expect(await screen.findByText("No warnings found")).toBeTruthy();
  });

  it("filters the warnings by status and name", async () => {
    const { user, backend } = renderPage();
    await screen.findByText("Steve");

    await user.click(screen.getByRole("combobox"));
    await user.click(
      await screen.findByRole("option", { name: "Expired (Overdue)" }),
    );
    await user.type(
      screen.getByPlaceholderText("Search by username..."),
      "  al ",
    );

    await waitFor(() =>
      expect(backend.inputsOf("admin.inactivity.list")).toContainEqual({
        status: "expired",
        search: "al",
        page: 0,
        limit: 20,
      } satisfies ListInput),
    );
  });

  it("resolves a warning after confirming", async () => {
    const { user, backend } = renderPage({
      "admin.inactivity.resolveManual": undefined,
    });
    await screen.findByText("Steve");

    await user.click(
      within(rowOf("Steve")).getByRole("button", { name: "Resolve" }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Resolve Inactivity Warning",
    });
    await user.click(within(dialog).getByRole("button", { name: "Resolve" }));

    expect(await screen.findByText("Warning resolved")).toBeTruthy();
    expect(backend.inputsOf("admin.inactivity.resolveManual")).toEqual([
      { id: 11 },
    ] satisfies RouterInput["admin"]["inactivity"]["resolveManual"][]);
  });

  it("removes a player only after REMOVE is typed", async () => {
    const { user, backend } = renderPage({
      "admin.inactivity.removeManual": undefined,
    });
    await screen.findByText("Alex");

    await user.click(
      within(rowOf("Alex")).getByRole("button", { name: "Remove now" }),
    );
    const dialog = await screen.findByRole("alertdialog");
    const confirm = within(dialog).getByRole("button", {
      name: "Remove Player",
    });
    expect(confirm).toHaveProperty("disabled", true);
    await user.type(
      within(dialog).getByRole("textbox", { name: "Type REMOVE to confirm" }),
      "REMOVE",
    );
    await user.click(confirm);

    expect(await screen.findByText("Player removed")).toBeTruthy();
    expect(backend.inputsOf("admin.inactivity.removeManual")).toEqual([
      { id: 12 },
    ] satisfies RouterInput["admin"]["inactivity"]["removeManual"][]);
  });

  it("shows the server's reason when a removal fails", async () => {
    const { user } = renderPage({
      "admin.inactivity.removeManual": fails(
        "SERVICE_UNAVAILABLE",
        "Discord is unreachable",
      ),
    });
    await screen.findByText("Alex");

    await user.click(
      within(rowOf("Alex")).getByRole("button", { name: "Remove now" }),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.type(
      within(dialog).getByRole("textbox", { name: "Type REMOVE to confirm" }),
      "REMOVE",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Remove Player" }),
    );

    expect(await screen.findByText("Discord is unreachable")).toBeTruthy();
  });

  it("runs the cleanup cycle and the overdue pass", async () => {
    const { user, backend } = renderPage({
      "admin.inactivity.triggerCleanup": undefined,
      "admin.inactivity.triggerResolveRemove": undefined,
    });
    const cleanup = screen.getByRole("button", { name: "Run Cleanup Now" });
    await waitFor(() => expect(cleanup).toHaveProperty("disabled", false));

    await user.click(cleanup);
    expect(await screen.findByText("Cleanup cycle completed")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Process Overdue" }));
    expect(await screen.findByText("Overdue warnings processed")).toBeTruthy();

    expect(backend.routes()).toContain("admin.inactivity.triggerCleanup");
    expect(backend.routes()).toContain("admin.inactivity.triggerResolveRemove");
  });

  it("keeps destructive actions off outside production", async () => {
    renderPage({
      "admin.inactivity.capabilities": { ...PRODUCTION, canMutate: false },
    });

    expect(
      await screen.findByText(/This is a non-production environment/),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Run Cleanup Now" }),
    ).toHaveProperty("disabled", true);
    expect(
      screen.getByRole("button", { name: "Process Overdue" }),
    ).toHaveProperty("disabled", true);
    await screen.findByText("Alex");
    expect(
      within(rowOf("Alex")).getByRole("button", {
        name: "Only available on the production deployment",
      }),
    ).toHaveProperty("disabled", true);
  });
});
