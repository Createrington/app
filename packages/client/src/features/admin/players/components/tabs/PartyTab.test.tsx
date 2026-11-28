import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { PartyTab } from "@/features/admin/players/components/tabs/PartyTab";
import { deferred } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Parties = RouterOutput["admin"]["parties"];
type Status = Parties["playerStatus"];
type Party = NonNullable<Status["party"]>;
type Ally = Status["allyOf"][number];

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

const ALLY: Ally = {
  id: 9,
  teamId: "team-9",
  name: "Iron Works",
  description: "",
  color: 2,
  freeToJoin: false,
  ownerUuid: "ec561538-f3fd-461d-aff5-086b22154bce",
  ownerName: "Alex",
  tagCode: null,
  tag: null,
  memberCount: 1,
  allyCount: 0,
  claimCount: null,
  forceloadCount: null,
  firstSeenAt: "2026-10-01T10:00:00.000Z",
  syncedAt: "2026-11-28T10:00:00.000Z",
};

const PARTY: Party = {
  ...ALLY,
  id: 7,
  teamId: "team-7",
  name: "Brass Bandits",
  description: "We build trains",
  color: 5,
  freeToJoin: true,
  ownerUuid: UUID,
  ownerName: "Steve",
  memberCount: 4,
  rank: "officer",
};

const MEMBERS: Parties["members"] = { members: [], allies: [] };

function renderTab(status: unknown) {
  return renderWith(<PartyTab playerUuid={UUID} />, {
    answers: {
      "admin.parties.playerStatus": status,
      "admin.parties.members": MEMBERS,
      "admin.parties.claims": null,
    },
    user: ADMIN,
  });
}

describe("PartyTab", () => {
  it("shows a spinner while the party loads", async () => {
    const pending = deferred();
    renderTab(pending.promise);

    expect(await screen.findByRole("status")).toBeTruthy();
    pending.resolve({ party: null, allyOf: [] });
    await screen.findByText("This player is not in a party.");
  });

  it("says the player is not in a party", async () => {
    renderTab({ party: null, allyOf: [] });

    expect(
      await screen.findByText("This player is not in a party."),
    ).toBeTruthy();
  });

  it("shows the party with a link to it in the parties tool", async () => {
    const { backend } = renderTab({ party: PARTY, allyOf: [] });

    expect(await screen.findByText("Brass Bandits")).toBeTruthy();
    expect(screen.getByText("We build trains")).toBeTruthy();
    expect(screen.getByText("Free to join")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Open in Parties" })
        .getAttribute("href"),
    ).toBe("/admin/tools/parties?party=7");
    expect(backend.inputsOf("admin.parties.playerStatus")).toEqual([
      { serverId: 1, playerUuid: UUID },
    ]);
  });

  it("lists the parties the player is an ally of", async () => {
    renderTab({ party: null, allyOf: [ALLY] });

    expect(await screen.findByText("Ally of · 1")).toBeTruthy();
    expect(screen.getByText("Iron Works")).toBeTruthy();
    expect(screen.getByText("1 member")).toBeTruthy();
  });
});
