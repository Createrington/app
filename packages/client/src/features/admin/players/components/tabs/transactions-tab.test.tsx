import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { TransactionsTab } from "@/features/admin/players/components/tabs/transactions-tab";
import { ADMIN, renderWith } from "@/test/render";

type Transactions = RouterOutput["admin"]["players"]["transactions"]["list"];
type Transaction = Transactions["items"][number];

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

const DEPOSIT: Transaction = {
  id: 1,
  amount: 250,
  balanceBefore: 100,
  balanceAfter: 350,
  transactionType: "admin_grant",
  description: "Event prize",
  createdAt: "2026-11-20T10:00:00.000Z",
};

const PAYMENT: Transaction = {
  ...DEPOSIT,
  id: 2,
  amount: -40.5,
  balanceBefore: 350,
  balanceAfter: 309.5,
  transactionType: "transfer_send",
  description: null,
};

function page(items: Transaction[]): Transactions {
  return {
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
  };
}

function renderTab(answer: unknown) {
  return renderWith(<TransactionsTab playerId={UUID} />, {
    answers: {
      "admin.players.transactions.list": answer,
      "admin.overlay.get": null,
    },
    user: ADMIN,
  });
}

describe("TransactionsTab", () => {
  it("signs each amount and shows the balance either side", async () => {
    renderTab(page([DEPOSIT, PAYMENT]));

    const deposit = (await screen.findByText("Event prize")).closest("tr")!;
    expect(within(deposit).getByText("+$250")).toBeTruthy();
    expect(within(deposit).getByText("$100")).toBeTruthy();
    expect(within(deposit).getByText("$350")).toBeTruthy();

    const payment = screen.getByText("transfer_send").closest("tr")!;
    expect(within(payment).getByText("-$40.50")).toBeTruthy();
    expect(within(payment).getByText("$309.50")).toBeTruthy();
    expect(screen.getByText("2 total")).toBeTruthy();
  });

  it("says so when there are no transactions", async () => {
    renderTab(page([]));

    expect(await screen.findByText("No transactions found")).toBeTruthy();
  });
});
