import { describe, it, expect, vi, beforeEach } from "vitest";

const { donationService } = vi.hoisted(() => ({
  donationService: {
    createCheckoutSession: vi.fn(),
    getActiveSubscription: vi.fn(),
    cancelSubscription: vi.fn(),
    reactivateSubscription: vi.fn(),
  },
}));

vi.mock("@/db", () => ({ Q: {} }));
vi.mock("@/services/auth/admin-status/admin-status.service", () => ({
  adminStatusService: { isAdmin: vi.fn() },
}));
vi.mock("@/services/redis", () => ({
  redisService: { enabled: false, isReady: false },
}));
vi.mock("@/services", () => ({
  getOptionalService: vi.fn(async () => donationService),
  Services: { DONATION_SERVICE: "donation" },
}));

import { userDonationsRouter } from "@/trpc/routers/user/donations";
import { userContext } from "@/tests/helpers/trpc";

function callerFor(discordId: string) {
  return userDonationsRouter.createCaller(userContext({ discordId }));
}

beforeEach(() => {
  vi.clearAllMocks();
  donationService.createCheckoutSession.mockResolvedValue({
    sessionId: "cs_1",
    url: "https://checkout.stripe.test/cs_1",
  });
  donationService.getActiveSubscription.mockResolvedValue(null);
});

describe("user.donations rate limits", () => {
  it("allows ten checkouts a minute per user and stops the eleventh before Stripe", async () => {
    const caller = callerFor("100000000000000021");
    const input = { type: "one_time" as const, amountCents: 500 };

    for (let i = 0; i < 10; i++) {
      await expect(caller.createCheckout(input)).resolves.toMatchObject({
        sessionId: "cs_1",
      });
    }

    await expect(caller.createCheckout(input)).rejects.toMatchObject({
      code: "TOO_MANY_REQUESTS",
    });
    expect(donationService.createCheckoutSession).toHaveBeenCalledTimes(10);
    await expect(
      callerFor("100000000000000022").createCheckout(input),
    ).resolves.toBeDefined();
  });

  it("allows thirty subscription reads a minute per user", async () => {
    const caller = callerFor("100000000000000023");

    for (let i = 0; i < 30; i++) {
      await expect(caller.activeSubscription()).resolves.toBeNull();
    }

    await expect(caller.activeSubscription()).rejects.toMatchObject({
      code: "TOO_MANY_REQUESTS",
    });
    expect(donationService.getActiveSubscription).toHaveBeenCalledTimes(30);
  });
});
