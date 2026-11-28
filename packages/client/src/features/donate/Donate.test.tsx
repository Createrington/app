import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Donate } from "@/features/donate/Donate";
import type { RouterOutput } from "@/lib/trpc";
import { fails, type Answer, type Answers } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

type History = RouterOutput["user"]["donations"]["history"];
type Subscription = RouterOutput["user"]["donations"]["activeSubscription"];

const SUBSCRIPTION: NonNullable<Subscription> = {
  subscriptionId: "sub_1",
  amountCents: 1000,
  currentPeriodEnd: "2026-12-15T12:00:00.000Z",
  cancelAtPeriodEnd: false,
};

const COMPLETED: History[number] = {
  id: 1,
  type: "one_time",
  amountCents: 1500,
  currency: "eur",
  status: "completed",
  createdAt: "2026-10-01T12:00:00.000Z",
  completedAt: "2026-10-01T12:01:00.000Z",
};

const CHECKOUT = { sessionId: "cs_1", url: "https://example.com/elsewhere" };

function answersWith({
  history = [],
  subscription = null,
  ...rest
}: { history?: History; subscription?: Answer } & Answers = {}): Answers {
  return {
    "user.donations.history": history,
    "user.donations.activeSubscription": subscription,
    ...rest,
  };
}

describe("Donate", () => {
  it("starts a one-time checkout for the preselected five euros", async () => {
    const { user, backend } = renderWith(<Donate />, {
      user: PLAYER,
      answers: answersWith({ "user.donations.createCheckout": CHECKOUT }),
    });

    await user.click(screen.getByRole("button", { name: "Donate €5.00" }));

    await waitFor(() =>
      expect(backend.inputsOf("user.donations.createCheckout")).toEqual([
        { type: "one_time", amountCents: 500 },
      ]),
    );
  });

  it("sends a monthly checkout for the tier the player picks", async () => {
    const { user, backend } = renderWith(<Donate />, {
      user: PLAYER,
      answers: answersWith({ "user.donations.createCheckout": CHECKOUT }),
    });

    await user.click(screen.getByRole("tab", { name: "Monthly" }));
    await user.click(screen.getByRole("button", { name: "€20/mo" }));
    await user.click(screen.getByRole("button", { name: "Donate €20.00/mo" }));

    await waitFor(() =>
      expect(backend.inputsOf("user.donations.createCheckout")).toEqual([
        { type: "monthly", amountCents: 2000 },
      ]),
    );
  });

  it("converts a custom amount to cents", async () => {
    const { user, backend } = renderWith(<Donate />, {
      user: PLAYER,
      answers: answersWith({ "user.donations.createCheckout": CHECKOUT }),
    });

    await user.click(screen.getByRole("button", { name: "Custom amount" }));
    await user.type(screen.getByPlaceholderText(/Enter amount/), "12.5");
    await user.click(screen.getByRole("button", { name: "Donate €12.50" }));

    await waitFor(() =>
      expect(backend.inputsOf("user.donations.createCheckout")).toEqual([
        { type: "one_time", amountCents: 1250 },
      ]),
    );
  });

  it("will not donate a custom amount outside one to a thousand euros", async () => {
    const { user } = renderWith(<Donate />, {
      user: PLAYER,
      answers: answersWith(),
    });

    await user.click(screen.getByRole("button", { name: "Custom amount" }));
    const amount = screen.getByPlaceholderText(/Enter amount/);
    await user.type(amount, "0.5");
    expect(screen.getByRole("button", { name: "Donate €0.50" })).toHaveProperty(
      "disabled",
      true,
    );

    await user.clear(amount);
    await user.type(amount, "1001");
    expect(
      screen.getByRole("button", { name: "Donate €1001.00" }),
    ).toHaveProperty("disabled", true);
  });

  it("explains why the checkout could not start", async () => {
    const { user } = renderWith(<Donate />, {
      user: PLAYER,
      answers: answersWith({
        "user.donations.createCheckout": fails(
          "PRECONDITION_FAILED",
          "Donations are not available at this time",
        ),
      }),
    });

    await user.click(screen.getByRole("button", { name: "Donate €5.00" }));

    expect(await screen.findByText("Failed to start checkout")).toBeTruthy();
    expect(
      screen.getByText("Donations are not available at this time"),
    ).toBeTruthy();
  });

  it("thanks a player with a completed donation and lists it", async () => {
    renderWith(<Donate />, {
      user: PLAYER,
      answers: answersWith({
        history: [
          COMPLETED,
          { ...COMPLETED, id: 2, type: "monthly", status: "pending" },
        ],
      }),
    });

    expect(
      await screen.findByText("Thank you for being a supporter!"),
    ).toBeTruthy();
    expect(screen.getByText("Your donation history")).toBeTruthy();
    expect(screen.getByText("€15.00")).toBeTruthy();
    expect(screen.getByText("€15.00/mo")).toBeTruthy();
    expect(screen.getByText("pending")).toBeTruthy();
  });

  it("does not thank a player whose donations never completed", async () => {
    const { backend } = renderWith(<Donate />, {
      user: PLAYER,
      answers: answersWith({
        history: [{ ...COMPLETED, status: "pending" }],
      }),
    });

    expect(await screen.findByText("Your donation history")).toBeTruthy();
    expect(backend.routes()).toContain("user.donations.history");
    expect(screen.queryByText("Thank you for being a supporter!")).toBeNull();
  });

  it("keeps a subscriber on one-time donations and lets them cancel", async () => {
    const { user, backend } = renderWith(<Donate />, {
      user: PLAYER,
      answers: answersWith({
        subscription: SUBSCRIPTION,
        "user.donations.cancelSubscription": {
          cancelAt: SUBSCRIPTION.currentPeriodEnd,
        },
      }),
    });

    expect(await screen.findByText("Active monthly subscription")).toBeTruthy();
    expect(screen.getByText(/€10\.00\/mo.*renews on/)).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Monthly" })).toHaveProperty(
      "disabled",
      true,
    );

    backend.answer("user.donations.activeSubscription", {
      ...SUBSCRIPTION,
      cancelAtPeriodEnd: true,
    });
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await screen.findByText("Subscription cancelled")).toBeTruthy();
    expect(await screen.findByText(/cancels on/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reactivate" })).toBeTruthy();
  });

  it("reactivates a subscription that is set to end", async () => {
    const { user, backend } = renderWith(<Donate />, {
      user: PLAYER,
      answers: answersWith({
        subscription: { ...SUBSCRIPTION, cancelAtPeriodEnd: true },
        "user.donations.reactivateSubscription": undefined,
      }),
    });

    await user.click(await screen.findByRole("button", { name: "Reactivate" }));

    expect(await screen.findByText("Subscription reactivated")).toBeTruthy();
    expect(backend.inputsOf("user.donations.reactivateSubscription")).toEqual([
      undefined,
    ]);
  });

  it("shows the cancel error from the server", async () => {
    const { user } = renderWith(<Donate />, {
      user: PLAYER,
      answers: answersWith({
        subscription: SUBSCRIPTION,
        "user.donations.cancelSubscription": fails(
          "NOT_FOUND",
          "No active subscription found",
        ),
      }),
    });

    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(
      await screen.findByText("Failed to cancel subscription"),
    ).toBeTruthy();
    expect(screen.getByText("No active subscription found")).toBeTruthy();
  });

  it("offers a retry when the subscription cannot be checked", async () => {
    const { user, backend } = renderWith(<Donate />, {
      user: PLAYER,
      answers: answersWith({ subscription: fails("BAD_REQUEST") }),
    });

    expect(
      await screen.findByText(
        "Couldn't check your monthly subscription right now.",
      ),
    ).toBeTruthy();
    backend.answer("user.donations.activeSubscription", SUBSCRIPTION);
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Active monthly subscription")).toBeTruthy();
  });
});
