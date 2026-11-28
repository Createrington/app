import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { OwnerAdmins } from "@/features/admin/owner/OwnerAdmins";
import type {
  AdminAuditEntry,
  AdminRow,
  DemoteResult,
  PromoteResult,
} from "@/features/admin/owner/types";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Admins = RouterOutput["owner"]["admins"];

const ALEX: AdminRow = {
  discordId: "100000000000000002",
  minecraftUuid: "ec561538-f3fd-461d-aff5-086b22154bce",
  minecraftUsername: "Alex",
  createdAt: "2026-06-01T10:00:00.000Z",
};

const AUDIT: AdminAuditEntry = {
  id: 1,
  actorDiscordId: "100000000000000099",
  actorUsername: "Owner",
  actionType: "admin_promote",
  description: null,
  targetPlayerName: "Alex",
  targetPlayerUuid: ALEX.minecraftUuid,
  reason: null,
  metadata: null,
  performedAt: "2026-06-01T10:00:00.000Z",
};

const CANDIDATES: Admins["searchPlayers"] = {
  players: [
    {
      discordId: "100000000000000001",
      minecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
      minecraftUsername: "Steve",
    },
  ],
};

const PREVIEW: Admins["previewDemote"] = {
  inDb: true,
  hasDiscordRole: true,
  activeSessions: 2,
  serverCount: 2,
  minecraftUsername: "Alex",
};

function renderPage(answers: Record<string, unknown> = {}) {
  return renderWith(<OwnerAdmins />, {
    answers: {
      "owner.admins.list": { admins: [ALEX] },
      "owner.admins.auditLog": { entries: [AUDIT] },
      ...answers,
    },
    user: ADMIN,
  });
}

describe("OwnerAdmins", () => {
  it("lists the admins and the recent changes", async () => {
    const { backend } = renderPage();

    const row = (await screen.findByText(ALEX.discordId)).closest("tr")!;
    expect(within(row).getByText("Alex")).toBeTruthy();
    expect(await screen.findByText("by")).toBeTruthy();
    expect(backend.inputsOf("owner.admins.auditLog")).toEqual([{ limit: 20 }]);
  });

  it("says when there are no admins yet", async () => {
    renderPage({ "owner.admins.list": { admins: [] } });

    expect(await screen.findByText("No admins configured yet.")).toBeTruthy();
  });

  it("offers a retry when the admins fail to load", async () => {
    const { user, backend } = renderPage({
      "owner.admins.list": fails("FORBIDDEN", "Owner only"),
    });

    expect(
      await screen.findByText("Failed to load admins: Owner only"),
    ).toBeTruthy();
    backend.answer("owner.admins.list", { admins: [ALEX] });
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText(ALEX.discordId)).toBeTruthy();
  });

  it("promotes a searched player and says the Discord role was added", async () => {
    const promoted: PromoteResult = {
      discordRoleAdded: true,
      minecraftUsername: "Steve",
    };
    const { user, backend } = renderPage({
      "owner.admins.searchPlayers": CANDIDATES,
      "owner.admins.promote": promoted,
    });

    await screen.findByText(ALEX.discordId);
    await user.click(screen.getByRole("button", { name: "Promote" }));
    await user.type(
      screen.getByPlaceholderText("Search by Minecraft username or Discord ID"),
      "ste",
    );
    await user.click(await screen.findByRole("button", { name: /Steve/ }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Promote",
      }),
    );

    expect(
      await screen.findByText("Promoted Steve + Discord role"),
    ).toBeTruthy();
    expect(backend.inputsOf("owner.admins.promote")).toEqual([
      { discordId: "100000000000000001" },
    ]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("says when the Discord role could not be added on promote", async () => {
    const { user } = renderPage({
      "owner.admins.searchPlayers": CANDIDATES,
      "owner.admins.promote": {
        discordRoleAdded: false,
        minecraftUsername: null,
      },
    });

    await screen.findByText(ALEX.discordId);
    await user.click(screen.getByRole("button", { name: "Promote" }));
    await user.type(
      screen.getByPlaceholderText("Search by Minecraft username or Discord ID"),
      "ste",
    );
    await user.click(await screen.findByRole("button", { name: /Steve/ }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Promote",
      }),
    );

    expect(
      await screen.findByText("Promoted Steve (Discord role failed)"),
    ).toBeTruthy();
  });

  it("demotes an admin and sums up what was revoked", async () => {
    const demoted: DemoteResult = {
      removedFromDb: true,
      discordRoleRemoved: true,
      rconResults: [
        { serverId: 1, success: true },
        { serverId: 2, success: false, error: "offline" },
      ],
      minecraftUsername: "Alex",
    };
    const { user, backend } = renderPage({
      "owner.admins.previewDemote": PREVIEW,
      "owner.admins.demote": demoted,
    });

    await screen.findByText(ALEX.discordId);
    await user.click(screen.getByRole("button", { name: "Demote" }));
    await screen.findByText("Remove DB admin entry");
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Demote",
      }),
    );

    expect(
      await screen.findByText("Demoted Alex (DB, Discord role, OP 1/2)"),
    ).toBeTruthy();
    expect(backend.inputsOf("owner.admins.demote")).toEqual([
      { discordId: ALEX.discordId },
    ]);
  });
});
