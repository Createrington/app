import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RowDetails } from "@/features/leaderboards/components/row-details";
import type { User } from "@/contexts/auth/types";
import { PLAYER, renderWith } from "@/test/render";

const ALEX_UUID = "ec561538-f3fd-461d-aff5-086b22154bce";

const ACTIVITY = {
  online: false,
  currentSessionSeconds: null,
  totalSeconds: 0,
  currentStreak: 0,
  mostActiveDay: null,
  days: {},
  today: "2026-11-28",
};

function renderDetails({
  user = null,
  showRecords = true,
  uuid = ALEX_UUID,
}: { user?: User | null; showRecords?: boolean; uuid?: string } = {}) {
  const onTabChange = vi.fn();
  const rendered = renderWith(
    <RowDetails
      minecraftUuid={uuid}
      minecraftUsername="Alex"
      showRecords={showRecords}
      tab="records"
      onTabChange={onTabChange}
      onPick={vi.fn()}
    />,
    {
      user,
      answers: {
        "public.leaderboards.recordsHeld": [],
        "public.leaderboards.activity": ACTIVITY,
      },
    },
  );
  return { ...rendered, onTabChange };
}

describe("RowDetails", () => {
  it("offers to compare the player with the signed in one", async () => {
    renderDetails({ user: PLAYER });

    const link = screen.getByRole("link", { name: "Compare with you" });
    expect(link.getAttribute("href")).toBe(
      "/leaderboards/compare?a=Alex&b=Steve",
    );
    await screen.findByText("No contested records right now.");
  });

  it("leaves the rival open for a visitor", async () => {
    renderDetails();

    expect(
      screen.getByRole("link", { name: "Compare with…" }).getAttribute("href"),
    ).toBe("/leaderboards/compare?a=Alex");
    await screen.findByText("No contested records right now.");
  });

  it("does not compare the signed in player with themselves", async () => {
    renderDetails({ user: PLAYER, uuid: PLAYER.minecraftUuid });

    expect(
      screen.getByRole("link", { name: "Compare with…" }).getAttribute("href"),
    ).toBe("/leaderboards/compare?a=Alex");
    await screen.findByText("No contested records right now.");
  });

  it("switches to the activity tab", async () => {
    const { user, onTabChange } = renderDetails();
    await screen.findByText("No contested records right now.");

    await user.click(screen.getByRole("tab", { name: "Activity" }));

    expect(onTabChange).toHaveBeenCalledWith("activity");
  });

  it("shows only the activity when records are not on this board", async () => {
    renderDetails({ showRecords: false });

    expect(await screen.findByText("Most active")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });
});
