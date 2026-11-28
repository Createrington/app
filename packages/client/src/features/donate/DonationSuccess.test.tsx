import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DonationSuccess } from "@/features/donate/DonationSuccess";
import { renderWith } from "@/test/render";

describe("DonationSuccess", () => {
  it("shows the Stripe session as a reference", () => {
    renderWith(<DonationSuccess />, {
      path: "/donate/success?session_id=cs_test_123",
    });

    expect(screen.getByText("Thank you!")).toBeTruthy();
    expect(screen.getByText("ref: cs_test_123")).toBeTruthy();
  });

  it("leaves the reference out when there is no session", () => {
    renderWith(<DonationSuccess />, { path: "/donate/success" });

    expect(screen.queryByText(/^ref:/)).toBeNull();
    expect(
      screen.getByRole("link", { name: "Back to home" }).getAttribute("href"),
    ).toBe("/");
  });
});
