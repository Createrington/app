import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { AdminLogs } from "@/features/admin/AdminLogs";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Logs = RouterOutput["admin"]["logs"];
type Action = Logs["list"]["items"][number];
type ListInput = RouterInput["admin"]["logs"]["list"];

const DESCRIBED: Action = {
  id: 1,
  adminDiscordId: "100000000000000002",
  adminUsername: "alex",
  actionType: "player_ban",
  description: "Banned Steve for x-ray",
  targetPlayerUuid: null,
  targetPlayerName: "Steve",
  tableName: null,
  fieldName: null,
  oldValue: null,
  newValue: null,
  reason: "x-ray",
  serverId: null,
  performedAt: "2026-11-27T10:00:00.000Z",
  metadata: { durationDays: 7 },
};

const FIELD_CHANGE: Action = {
  ...DESCRIBED,
  id: 2,
  adminUsername: "sam",
  actionType: "player_update",
  description: null,
  tableName: "player",
  fieldName: "discord_id",
  oldValue: "1001",
  newValue: "1002",
  reason: null,
  metadata: null,
};

function page(items: Action[]): Logs["list"] {
  return {
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
  };
}

function lastList(inputs: unknown[]) {
  return inputs[inputs.length - 1] as ListInput;
}

function renderPage(answers: Record<string, unknown> = {}) {
  return renderWith(<AdminLogs />, {
    answers: {
      "admin.logs.admins": ["alex", "sam"],
      "admin.logs.list": page([DESCRIBED, FIELD_CHANGE]),
      ...answers,
    },
    user: ADMIN,
  });
}

describe("AdminLogs", () => {
  it("describes each entry, from its text or from what it changed", async () => {
    renderPage();

    expect(await screen.findByText("Banned Steve for x-ray")).toBeTruthy();
    const change = screen
      .getByText("player.discord_id for Steve")
      .closest("tr")!;
    expect(within(change).getByText("1001")).toBeTruthy();
    expect(within(change).getByText("1002")).toBeTruthy();
  });

  it("shows the metadata of an entry that has some", async () => {
    const { user } = renderPage();

    const row = (await screen.findByText("Banned Steve for x-ray")).closest(
      "tr",
    )!;
    expect(
      within(
        screen.getByText("player.discord_id for Steve").closest("tr")!,
      ).queryByRole("button", { name: "View metadata" }),
    ).toBeNull();
    await user.click(
      within(row).getByRole("button", { name: "View metadata" }),
    );

    const dialog = screen.getByRole("dialog", { name: "Entry Metadata" });
    expect(within(dialog).getByText(/"durationDays": 7/)).toBeTruthy();
  });

  it("searches the logs trimmed and filters by admin", async () => {
    const { user, backend } = renderPage();

    await screen.findByText("Banned Steve for x-ray");
    await user.type(screen.getByPlaceholderText("Search logs..."), "  ban  ");
    await user.click(
      screen
        .getAllByRole("combobox")
        .find((box) => box.textContent === "All Admins")!,
    );
    await user.click(await screen.findByRole("option", { name: "sam" }));

    await waitFor(() =>
      expect(lastList(backend.inputsOf("admin.logs.list"))).toEqual({
        orderBy: "performedAt",
        orderDirection: "desc",
        search: "ban",
        adminUsername: "sam",
        page: 0,
        limit: 20,
      }),
    );
  });

  it("says when there are no entries", async () => {
    renderPage({ "admin.logs.list": page([]) });

    expect(await screen.findByText("No log entries found")).toBeTruthy();
  });

  it("shows the error when the logs fail to load", async () => {
    renderPage({
      "admin.logs.list": fails("INTERNAL_SERVER_ERROR", "Logs unavailable"),
    });

    expect(await screen.findByText(/Logs unavailable/)).toBeTruthy();
  });
});
