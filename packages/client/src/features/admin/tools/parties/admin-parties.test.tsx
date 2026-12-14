import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminParties } from "@/features/admin/tools/parties/admin-parties";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Party = RouterOutput["admin"]["parties"]["list"][number];
type Stats = RouterOutput["admin"]["parties"]["stats"];
type Members = RouterOutput["admin"]["parties"]["members"];
type Purge = RouterOutput["admin"]["parties"]["purge"];
type Treasury = RouterOutput["admin"]["parties"]["treasury"]["list"][number];
type Operations =
  RouterOutput["admin"]["parties"]["treasury"]["operations"]["list"];

const BRASS: Party = {
  id: 1,
  teamId: "team-brass",
  name: "Brass Works",
  description: "Gears and trains",
  color: 0xffaa00,
  freeToJoin: true,
  ownerUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  ownerName: "Steve",
  tagCode: null,
  tag: "BRW",
  memberCount: 3,
  allyCount: 1,
  claimCount: 40,
  forceloadCount: 2,
  firstSeenAt: "2026-01-01T00:00:00.000Z",
  syncedAt: "2026-11-27T00:00:00.000Z",
};

const ANDESITE: Party = {
  ...BRASS,
  id: 2,
  teamId: "team-andesite",
  name: "Andesite Alley",
  description: "",
  freeToJoin: false,
  ownerUuid: "ec561538-f3fd-461d-aff5-086b22154bce",
  ownerName: "Alex",
  tag: null,
  memberCount: 8,
  allyCount: 0,
  claimCount: null,
  forceloadCount: null,
};

const STATS: Stats = {
  parties: 2,
  taggedParties: 1,
  players: 11,
  claimCount: 40,
  forceloadCount: 5,
  lastSyncedAt: "2026-11-27T00:00:00.000Z",
  claimsSyncedAt: "2026-11-27T00:00:00.000Z",
};

const MEMBERS: Members = {
  members: [
    {
      minecraftUuid: BRASS.ownerUuid,
      minecraftUsername: "Steve",
      rank: "owner",
      claimCount: 30,
      forceloadCount: 2,
    },
    {
      minecraftUuid: "11111111-1111-4111-8111-111111111111",
      minecraftUsername: "Builder",
      rank: "officer",
      claimCount: 10,
      forceloadCount: 0,
    },
  ],
  allies: [],
};

const BRASS_TREASURY: Treasury = {
  id: 7,
  teamId: BRASS.teamId,
  name: "Brass Works",
  balance: 350,
  officerSpending: true,
  status: "active",
  revision: 2,
  createdAt: "2026-12-01T00:00:00.000Z",
  archivedAt: null,
};

const NO_OPERATIONS: Operations = {
  items: [],
  pagination: { page: 0, limit: 20, total: 0, totalPages: 0 },
};

function renderPage(answers: Answers = {}, path = "/admin/tools/parties") {
  return renderWith(<AdminParties />, {
    user: ADMIN,
    path,
    answers: {
      "admin.parties.stats": STATS,
      "admin.parties.list": [BRASS, ANDESITE],
      "admin.parties.treasury.list": [],
      ...answers,
    },
  });
}

function partyNames(): string[] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).queryAllByRole("cell")[1]?.textContent ?? "")
    .filter(Boolean);
}

describe("AdminParties", () => {
  it("shows the party totals", async () => {
    renderPage();

    expect(await screen.findByText("1 without a team tag")).toBeTruthy();
    expect(screen.getByText("5.5 per party on average")).toBeTruthy();
    expect(screen.getByText("5 forceloaded")).toBeTruthy();
    expect(screen.getByText("50% of parties")).toBeTruthy();
  });

  it("says claims need OPAC when the server has none", async () => {
    renderPage({
      "admin.parties.stats": {
        ...STATS,
        claimCount: null,
        forceloadCount: null,
      },
    });

    expect(await screen.findByText("Needs OPAC on the server")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Browse chunks" })).toBeNull();
  });

  it("offers a retry when the totals cannot be loaded", async () => {
    renderPage({
      "admin.parties.stats": fails("INTERNAL_SERVER_ERROR", "boom"),
    });

    expect(
      await screen.findByText("Failed to load the party totals: boom"),
    ).toBeTruthy();
  });

  it("lists the parties by name", async () => {
    renderPage();

    expect(await screen.findByText("Parties (2)")).toBeTruthy();
    const [first, second] = partyNames();
    expect(first).toContain("Andesite Alley");
    expect(second).toContain("Brass Works");
    expect(screen.getByText("Free to join")).toBeTruthy();
    expect(screen.getByText("Invite only")).toBeTruthy();
  });

  it("sorts by members, most first, and flips on a second click", async () => {
    const { user } = renderPage();
    await screen.findByText("Parties (2)");

    await user.click(screen.getByRole("button", { name: /Members/ }));
    expect(partyNames()[0]).toContain("Andesite Alley");
    await user.click(screen.getByRole("button", { name: /Members/ }));
    expect(partyNames()[0]).toContain("Brass Works");
  });

  it("searches by party, tag or owner", async () => {
    const { user } = renderPage();
    await screen.findByText("Parties (2)");

    await user.type(
      screen.getByPlaceholderText("Search by party, tag or owner..."),
      "brw",
    );

    await waitFor(() => expect(screen.getByText("Parties (1)")).toBeTruthy());
    expect(partyNames()[0]).toContain("Brass Works");
  });

  it("says when the search matches no party", async () => {
    const { user } = renderPage();
    await screen.findByText("Parties (2)");

    await user.type(
      screen.getByPlaceholderText("Search by party, tag or owner..."),
      "zzz",
    );

    expect(
      await screen.findByText("No party matches the search."),
    ).toBeTruthy();
  });

  it("says when no party has been synced", async () => {
    renderPage({ "admin.parties.list": [] });

    expect(
      await screen.findByText("No party has been synced from the server yet."),
    ).toBeTruthy();
  });

  it("opens a party to show its members, allies and territory", async () => {
    const { user, backend } = renderPage({
      "admin.parties.members": MEMBERS,
      "admin.parties.claims": [
        { dimension: "minecraft:overworld", claimCount: 40, forceloadCount: 2 },
      ],
    });
    await screen.findByText("Parties (2)");

    await user.click(screen.getAllByText("Brass Works")[0]);

    expect(await screen.findByText("Members · 2")).toBeTruthy();
    expect(screen.getByText("Officer")).toBeTruthy();
    expect(
      screen.getByText("No player holds the ally rank in this party."),
    ).toBeTruthy();
    expect(screen.getByText("Territory · 40 chunks")).toBeTruthy();
    expect(screen.getByText("Overworld")).toBeTruthy();
    expect(backend.inputsOf("admin.parties.members")).toEqual([
      { partyId: 1 },
    ] satisfies RouterInput["admin"]["parties"]["members"][]);
  });

  it("shows the treasury of a party that has one and opens its ledger", async () => {
    const { user, backend } = renderPage({
      "admin.overlay.get": null,
      "admin.parties.members": MEMBERS,
      "admin.parties.claims": null,
      "admin.parties.treasury.list": [BRASS_TREASURY],
      "admin.parties.treasury.operations.list": NO_OPERATIONS,
    });
    await screen.findByText("Parties (2)");

    await user.click(screen.getAllByText("Brass Works")[0]);

    expect(
      await screen.findByRole("heading", { name: "Treasury · $350" }),
    ).toBeTruthy();
    expect(screen.getByText("Active")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "View ledger" }));

    const dialog = await screen.findByRole("dialog", { name: "Treasuries" });
    expect(
      await within(dialog).findByText(
        "The game server has not sent this Treasury a request yet.",
      ),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.parties.treasury.operations.list")).toEqual([
      { treasuryId: 7, page: 0, limit: 20 },
    ] satisfies RouterInput["admin"]["parties"]["treasury"]["operations"]["list"][]);
  });

  it("opens every treasury from the header", async () => {
    const { user } = renderPage({ "admin.overlay.get": null });
    await screen.findByText("Parties (2)");

    await user.click(screen.getByRole("button", { name: "Treasuries" }));

    expect(
      await within(
        await screen.findByRole("dialog", { name: "Treasuries" }),
      ).findByText("No party has used its Treasury yet."),
    ).toBeTruthy();
  });

  it("opens the party named in the address", async () => {
    renderPage(
      {
        "admin.parties.members": MEMBERS,
        "admin.parties.claims": null,
      },
      "/admin/tools/parties?party=1",
    );

    expect(await screen.findByText("Members · 2")).toBeTruthy();
    expect(screen.queryByText(/^Territory/)).toBeNull();
  });

  it("says when a party's members cannot be loaded", async () => {
    renderPage(
      {
        "admin.parties.members": fails("NOT_FOUND", "Party not found"),
        "admin.parties.claims": null,
      },
      "/admin/tools/parties?party=1",
    );

    expect(
      await screen.findByText("Failed to load the members: Party not found"),
    ).toBeTruthy();
  });

  it("purges departed members after confirming and reports the result", async () => {
    const result: Purge = {
      serverId: 1,
      checked: 11,
      removed: [
        {
          minecraftUuid: "11111111-1111-4111-8111-111111111111",
          playerName: "Builder",
          partyName: "Brass Works",
        },
        {
          minecraftUuid: "22222222-2222-4222-8222-222222222222",
          playerName: "Miner",
          partyName: "Brass Works",
        },
      ],
      skipped: 0,
      failed: 1,
    };
    const { user, backend } = renderPage({ "admin.parties.purge": result });
    await screen.findByText("Parties (2)");

    await user.click(screen.getByRole("button", { name: "Purge" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Purge departed members?",
    });
    await user.click(within(dialog).getByRole("button", { name: "Purge" }));

    expect(
      await screen.findByText(
        "Removed 2 departed members from their parties. 1 could not be removed, see the server log.",
      ),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.parties.purge")).toEqual([
      { serverId: 1 },
    ] satisfies RouterInput["admin"]["parties"]["purge"][]);
  });

  it("says when a purge found nobody to remove", async () => {
    const { user } = renderPage({
      "admin.parties.purge": {
        serverId: 1,
        checked: 11,
        removed: [],
        skipped: 0,
        failed: 0,
      },
    });
    await screen.findByText("Parties (2)");

    await user.click(screen.getByRole("button", { name: "Purge" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Purge" }));

    expect(
      await screen.findByText("No departed members to remove."),
    ).toBeTruthy();
  });

  it("shows why a purge was refused", async () => {
    const { user } = renderPage({
      "admin.parties.purge": fails(
        "PRECONDITION_FAILED",
        "Purging parties only runs on the production deployment",
      ),
    });
    await screen.findByText("Parties (2)");

    await user.click(screen.getByRole("button", { name: "Purge" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Purge" }));

    expect(
      await screen.findByText(
        "Purging parties only runs on the production deployment",
      ),
    ).toBeTruthy();
  });
});
