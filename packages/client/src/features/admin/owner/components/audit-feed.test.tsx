import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuditFeed } from "@/features/admin/owner/components/audit-feed";
import type { AdminAuditEntry } from "@/features/admin/owner/types";
import { renderWith } from "@/test/render";

const PROMOTE: AdminAuditEntry = {
  id: 1,
  actorDiscordId: "100000000000000099",
  actorUsername: "Owner",
  actionType: "admin_promote",
  description: null,
  targetPlayerName: "Alex",
  targetPlayerUuid: null,
  reason: "Trusted moderator",
  metadata: null,
  performedAt: "2026-06-01T10:00:00.000Z",
};

const DEMOTE: AdminAuditEntry = {
  ...PROMOTE,
  id: 2,
  actionType: "admin_demote",
  targetPlayerName: null,
  reason: null,
};

describe("AuditFeed", () => {
  it("labels promotions and demotions with who did them", () => {
    renderWith(<AuditFeed entries={[PROMOTE, DEMOTE]} isLoading={false} />);

    expect(screen.getByText("Promote")).toBeTruthy();
    expect(screen.getByText("Demote")).toBeTruthy();
    expect(screen.getByText("Alex")).toBeTruthy();
    expect(screen.getByText("unknown")).toBeTruthy();
    expect(screen.getAllByText("Owner")).toHaveLength(2);
    expect(screen.getByText("“Trusted moderator”")).toBeTruthy();
  });

  it("says when it is loading or empty", () => {
    const { rerender } = renderWith(<AuditFeed entries={[]} isLoading />);
    expect(screen.getByText("Loading…")).toBeTruthy();

    rerender(<AuditFeed entries={[]} isLoading={false} />);
    expect(screen.getByText("No entries yet.")).toBeTruthy();
  });
});
