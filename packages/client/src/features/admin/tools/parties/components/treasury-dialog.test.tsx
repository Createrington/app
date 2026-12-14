import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TreasuryDialog } from "@/features/admin/tools/parties/components/treasury-dialog";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Treasury = RouterOutput["admin"]["parties"]["treasury"]["list"][number];
type Operations =
  RouterOutput["admin"]["parties"]["treasury"]["operations"]["list"];
type Operation = Operations["items"][number];
type OperationsInput =
  RouterInput["admin"]["parties"]["treasury"]["operations"]["list"];

const STEVE = "8667ba71-b85a-4004-af54-457a9734eed7";

const BRASS: Treasury = {
  id: 7,
  teamId: "team-brass",
  name: "Brass Works",
  balance: 350,
  officerSpending: false,
  status: "active",
  revision: 2,
  createdAt: "2026-12-01T00:00:00.000Z",
  archivedAt: null,
};

const ANDESITE: Treasury = {
  ...BRASS,
  id: 8,
  teamId: "team-andesite",
  name: "Andesite Alley",
  balance: 1250,
  officerSpending: true,
};

const OLD_GUARD: Treasury = {
  ...BRASS,
  id: 9,
  teamId: "team-old-guard",
  name: "Aaa Old Guard",
  balance: 0,
  status: "archived",
  archivedAt: "2026-12-10T00:00:00.000Z",
};

const CONTRIBUTION: Operation = {
  id: "11111111-1111-4111-8111-111111111111",
  kind: "contribute_bank",
  source: "block",
  actorUuid: STEVE,
  actorName: "Steve",
  actorRank: "owner",
  block: { dimension: "minecraft:overworld", x: 10, y: 64, z: -20 },
  statusCode: 200,
  failure: null,
  entries: [
    {
      id: 41,
      type: "contribution_bank",
      amount: 150,
      balanceBefore: 200,
      balanceAfter: 350,
      purpose: null,
      officerSpending: null,
    },
  ],
  createdAt: "2026-12-14T10:00:00.000Z",
};

const REJECTED: Operation = {
  ...CONTRIBUTION,
  id: "22222222-2222-4222-8222-222222222222",
  statusCode: 400,
  failure: {
    message: "Player cannot cover a contribution of 500",
    code: "INSUFFICIENT_FUNDS",
  },
  entries: [],
};

const CONVEYOR: Operation = {
  ...CONTRIBUTION,
  id: "33333333-3333-4333-8333-333333333333",
  kind: "deposit_cash",
  source: "automation",
  actorUuid: null,
  actorName: null,
  actorRank: null,
  entries: [
    {
      id: 40,
      type: "contribution_cash",
      amount: 200,
      balanceBefore: 0,
      balanceAfter: 200,
      purpose: null,
      officerSpending: null,
    },
  ],
};

const PERMISSION: Operation = {
  ...CONTRIBUTION,
  id: "44444444-4444-4444-8444-444444444444",
  kind: "set_officer_spending",
  entries: [
    {
      id: 42,
      type: "permission_change",
      amount: 0,
      balanceBefore: 350,
      balanceAfter: 350,
      purpose: null,
      officerSpending: true,
    },
  ],
};

function page(items: Operation[]): Operations {
  return {
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
  };
}

const OPERATIONS = "admin.parties.treasury.operations.list";

function renderDialog(
  answers: Answers = {},
  props: { initialTeamId?: string; syncedTeamIds?: string[] } = {},
) {
  return renderWith(
    <TreasuryDialog
      open
      onOpenChange={vi.fn()}
      serverId={1}
      initialTeamId={props.initialTeamId ?? null}
      syncedTeamIds={props.syncedTeamIds ? new Set(props.syncedTeamIds) : null}
    />,
    {
      user: ADMIN,
      answers: {
        "admin.overlay.get": null,
        "admin.parties.treasury.list": [BRASS, ANDESITE, OLD_GUARD],
        [OPERATIONS]: page([PERMISSION, CONTRIBUTION, CONVEYOR]),
        ...answers,
      },
    },
  );
}

function account(): HTMLElement {
  return screen.getByRole("combobox", { name: "Treasury" });
}

function requestRow(name: string): HTMLElement {
  const row = screen
    .getAllByRole("row")
    .find((candidate) => within(candidate).queryByText(name));
  if (!row) throw new Error(`No request row "${name}"`);
  return row;
}

describe("TreasuryDialog", () => {
  it("opens on the first open account with its state and its requests", async () => {
    const { backend } = renderDialog();

    expect(await screen.findByText("Cash deposit")).toBeTruthy();
    expect(account().textContent).toBe("Andesite Alley");
    expect(screen.getByText("$1,250")).toBeTruthy();
    expect(screen.getByText("Active")).toBeTruthy();
    expect(screen.getByText("On")).toBeTruthy();
    expect(backend.inputsOf(OPERATIONS)).toEqual([
      { treasuryId: 8, page: 0, limit: 20 },
    ] satisfies OperationsInput[]);
  });

  it("shows who sent a request, what it moved and the balance it left", async () => {
    renderDialog();
    await screen.findByText("Cash deposit");

    const contribution = within(requestRow("Bank contribution"));
    expect(contribution.getByText("Steve")).toBeTruthy();
    expect(contribution.getByText("+$150")).toBeTruthy();
    expect(contribution.getByText("$350")).toBeTruthy();
    expect(contribution.getByText("Applied")).toBeTruthy();

    const deposit = within(requestRow("Cash deposit"));
    expect(deposit.getByText("Conveyor")).toBeTruthy();
    expect(deposit.getByText("+$200")).toBeTruthy();
  });

  it("says when no party has used its Treasury", async () => {
    renderDialog({ "admin.parties.treasury.list": [] });

    expect(
      await screen.findByText("No party has used its Treasury yet."),
    ).toBeTruthy();
  });

  it("says when the treasuries cannot be loaded", async () => {
    renderDialog({
      "admin.parties.treasury.list": fails("INTERNAL_SERVER_ERROR", "boom"),
    });

    expect(
      await screen.findByText("Failed to load the treasuries: boom"),
    ).toBeTruthy();
  });

  it("says when the requests cannot be loaded", async () => {
    renderDialog({ [OPERATIONS]: fails("INTERNAL_SERVER_ERROR", "boom") });

    expect(await screen.findByText("boom")).toBeTruthy();
  });

  it("starts on the party it was opened for", async () => {
    const { backend } = renderDialog({}, { initialTeamId: "team-brass" });

    await screen.findByText("Cash deposit");
    expect(account().textContent).toBe("Brass Works");
    expect(backend.inputsOf(OPERATIONS)).toEqual([
      { treasuryId: 7, page: 0, limit: 20 },
    ] satisfies OperationsInput[]);
  });

  it("switches to another account, archived ones last", async () => {
    const { user, backend } = renderDialog();
    await screen.findByText("Cash deposit");

    await user.click(account());
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Andesite Alley",
      "Brass Works",
      "Aaa Old Guard (archived)",
    ]);
    await user.click(options[2]);

    await waitFor(() =>
      expect(account().textContent).toBe("Aaa Old Guard (archived)"),
    );
    await waitFor(() =>
      expect(backend.inputsOf(OPERATIONS)).toContainEqual({
        treasuryId: 9,
        page: 0,
        limit: 20,
      } satisfies OperationsInput),
    );
  });

  it("narrows the requests to the rejected ones", async () => {
    const { user, backend } = renderDialog({
      [OPERATIONS]: (input: OperationsInput) =>
        page(input.outcome === "rejected" ? [REJECTED] : [CONTRIBUTION]),
    });
    await screen.findByText("Bank contribution");

    await user.click(screen.getByRole("tab", { name: "Rejected" }));

    await waitFor(() =>
      expect(
        within(requestRow("Bank contribution")).getByText("Rejected"),
      ).toBeTruthy(),
    );
    expect(backend.inputsOf(OPERATIONS)).toContainEqual({
      treasuryId: 8,
      outcome: "rejected",
      page: 0,
      limit: 20,
    } satisfies OperationsInput);
  });

  it("says when no request matches the filter", async () => {
    const { user } = renderDialog({
      [OPERATIONS]: (input: OperationsInput) =>
        page(input.outcome === "rejected" ? [] : [CONTRIBUTION]),
    });
    await screen.findByText("Bank contribution");

    await user.click(screen.getByRole("tab", { name: "Rejected" }));

    expect(
      await screen.findByText("No request matches the filter."),
    ).toBeTruthy();
  });

  it("opens a rejected request to show why it was refused", async () => {
    const { user } = renderDialog({ [OPERATIONS]: page([REJECTED]) });

    await user.click(await screen.findByText("Bank contribution"));

    expect(
      screen.getByText(
        "Player cannot cover a contribution of 500 (INSUFFICIENT_FUNDS)",
      ),
    ).toBeTruthy();
    expect(screen.getByText("HTTP 400")).toBeTruthy();
    expect(screen.getByText("Owner")).toBeTruthy();
  });

  it("opens an applied request to show its ledger rows and copies a teleport to its block", async () => {
    const { user } = renderDialog({ [OPERATIONS]: page([CONTRIBUTION]) });

    await user.click(await screen.findByText("Bank contribution"));

    expect(
      screen.getByText("Contributed from a personal balance"),
    ).toBeTruthy();
    expect(screen.getByText("$200 to $350")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: /Overworld at 10 64 -20/ }),
    );

    expect(await navigator.clipboard.readText()).toBe(
      "/execute in minecraft:overworld run tp @s 10 64 -20",
    );
  });

  it("names the turn of a permission change", async () => {
    const { user } = renderDialog({ [OPERATIONS]: page([PERMISSION]) });

    await user.click(await waitFor(() => requestRow("Officer spending")));

    expect(screen.getByText("Officer spending turned on")).toBeTruthy();
  });

  it("flags an open account whose party was not in the last sync", async () => {
    renderDialog({}, { syncedTeamIds: ["team-brass"] });

    expect(
      await screen.findByText("This party was not in the last party sync."),
    ).toBeTruthy();
  });
});
