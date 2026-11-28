import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { AuditTab } from "@/features/admin/players/components/tabs/AuditTab";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Audit = RouterOutput["admin"]["players"]["audit"]["list"];
type Action = Audit["items"][number];

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

const RENAME: Action = {
  id: 1,
  adminDiscordId: "100000000000000002",
  adminUsername: "alex",
  actionType: "player_update",
  description: null,
  targetPlayerUuid: UUID,
  targetPlayerName: "Steve",
  tableName: "player",
  fieldName: "minecraft_username",
  oldValue: "Steve",
  newValue: '{"name":"Steve2"}',
  reason: "account change",
  serverId: 2,
  performedAt: "2026-11-20T10:00:00.000Z",
  metadata: { ticket: 105 },
};

function page(items: Action[]): Audit {
  return {
    items,
    pagination: { page: 0, limit: 10, total: items.length, totalPages: 1 },
  };
}

function renderTab(answer: unknown) {
  return renderWith(<AuditTab playerId={UUID} />, {
    answers: { "admin.players.audit.list": answer },
    user: ADMIN,
  });
}

describe("AuditTab", () => {
  it("shows what changed, why and who did it", async () => {
    renderTab(page([RENAME]));

    expect(await screen.findByText("player_update")).toBeTruthy();
    expect(screen.getByText("Server 2")).toBeTruthy();
    expect(screen.getByText("minecraft_username")).toBeTruthy();
    expect(screen.getByText("Steve")).toBeTruthy();
    expect(screen.getByText("account change")).toBeTruthy();
    expect(screen.getByText(/Performed by alex on/)).toBeTruthy();
    expect(screen.getByText("1 total actions")).toBeTruthy();
  });

  it("pretty prints a JSON value", async () => {
    renderTab(page([RENAME]));

    const value = await screen.findByText(/"name": "Steve2"/);
    expect(value.textContent).toBe('{\n  "name": "Steve2"\n}');
  });

  it("reveals the metadata on demand", async () => {
    const { user } = renderTab(page([RENAME]));

    await user.click(
      await screen.findByRole("button", { name: "View Metadata" }),
    );

    expect(screen.getByText(/"ticket": 105/)).toBeTruthy();
  });

  it("says so when nothing was logged", async () => {
    renderTab(page([]));

    expect(await screen.findByText("No audit log entries found")).toBeTruthy();
  });

  it("shows the error when the log fails to load", async () => {
    renderTab(fails("INTERNAL_SERVER_ERROR", "Audit unavailable"));

    expect(await screen.findByText("Audit unavailable")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
  });
});
