import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { OwnerDonations } from "@/features/admin/owner/owner-donations";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Donations = RouterOutput["owner"]["donations"];
type Donation = Donations["list"]["items"][number];
type ListInput = RouterInput["owner"]["donations"]["list"];

const ONE_TIME: Donation = {
  id: 501,
  playerDiscordId: "100000000000000001",
  type: "one_time",
  amountCents: 1250,
  currency: "eur",
  stripeSessionId: "cs_1",
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  status: "completed",
  supporterRoleGranted: true,
  createdAt: "2026-11-20T10:00:00.000Z",
  completedAt: "2026-11-20T10:01:00.000Z",
};

const MONTHLY: Donation = {
  ...ONE_TIME,
  id: 502,
  type: "monthly",
  amountCents: 500,
  status: "refunded",
};

const STATS: Donations["stats"] = {
  totalRaisedCents: 123456,
  donorCount: 14,
  donationCount: 40,
};

const SUB_STATS: Donations["subscriptionStats"] = {
  activeCount: 6,
  cancellingCount: 1,
  mrrCents: 3000,
};

function page(items: Donation[]): Donations["list"] {
  return {
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
  };
}

function lastList(inputs: unknown[]) {
  return inputs[inputs.length - 1] as ListInput;
}

function renderPage(answers: Record<string, unknown> = {}) {
  return renderWith(<OwnerDonations />, {
    answers: {
      "owner.donations.stats": STATS,
      "owner.donations.subscriptionStats": SUB_STATS,
      "owner.donations.list": page([ONE_TIME, MONTHLY]),
      ...answers,
    },
    user: ADMIN,
  });
}

describe("OwnerDonations", () => {
  it("shows what was raised and the subscriptions, in euros", async () => {
    renderPage();

    expect(await screen.findByText("1.234,56 €")).toBeTruthy();
    expect(screen.getByText("14")).toBeTruthy();
    expect(await screen.findByText("30,00 €")).toBeTruthy();
    expect(screen.getByText("6")).toBeTruthy();
  });

  it("lists each donation with its type, amount and status", async () => {
    renderPage();

    const first = (await screen.findByText("501")).closest("tr")!;
    expect(within(first).getByText("One-time")).toBeTruthy();
    expect(within(first).getByText("12,50 €")).toBeTruthy();
    expect(within(first).getByText("Completed")).toBeTruthy();
    const second = screen.getByText("502").closest("tr")!;
    expect(within(second).getByText("Monthly")).toBeTruthy();
    expect(within(second).getByText("Refunded")).toBeTruthy();
  });

  it("filters by Discord id, status and type", async () => {
    const { user, backend } = renderPage();

    await screen.findByText("501");
    await user.type(
      screen.getByPlaceholderText("Search by Discord ID..."),
      "1000",
    );
    await user.click(
      screen
        .getAllByRole("combobox")
        .find((box) => box.textContent === "All Statuses")!,
    );
    await user.click(await screen.findByRole("option", { name: "Pending" }));
    await user.click(
      screen
        .getAllByRole("combobox")
        .find((box) => box.textContent === "All Types")!,
    );
    await user.click(await screen.findByRole("option", { name: "Monthly" }));

    await waitFor(() =>
      expect(lastList(backend.inputsOf("owner.donations.list"))).toEqual({
        discordId: "1000",
        status: "pending",
        type: "monthly",
        page: 0,
        limit: 20,
      }),
    );
  });

  it("says when there are no donations", async () => {
    renderPage({ "owner.donations.list": page([]) });

    expect(await screen.findByText("No donations found")).toBeTruthy();
  });

  it("shows each stats error on its own", async () => {
    renderPage({
      "owner.donations.stats": fails("INTERNAL_SERVER_ERROR", "DB down"),
      "owner.donations.subscriptionStats": fails(
        "SERVICE_UNAVAILABLE",
        "Stripe down",
      ),
    });

    expect(
      await screen.findByText("Failed to load donation statistics: DB down"),
    ).toBeTruthy();
    expect(
      await screen.findByText(
        "Failed to load subscription statistics: Stripe down",
      ),
    ).toBeTruthy();
    expect(await screen.findByText("501")).toBeTruthy();
  });
});
