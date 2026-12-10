import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApproveDialog } from "@/features/admin/gallery/components/approve-dialog";
import { ADMIN, renderWith } from "@/test/render";

function renderDialog(
  props: Partial<Parameters<typeof ApproveDialog>[0]> = {},
) {
  return renderWith(
    <ApproveDialog
      open
      onOpenChange={vi.fn()}
      authorName="Steve"
      rewardAmount={250}
      capReached={false}
      onConfirm={vi.fn(() => Promise.resolve())}
      {...props}
    />,
    { user: ADMIN },
  );
}

describe("ApproveDialog", () => {
  it("says no reward is paid when the amount is zero", () => {
    renderDialog({ rewardAmount: 0 });

    expect(screen.getByText(/No reward will be paid\./)).toBeTruthy();
  });

  it("says the weekly cap stops the reward even when an amount is set", () => {
    renderDialog({ capReached: true });

    expect(
      screen.getByText(
        /The weekly cap is reached, so no reward will be paid\./,
      ),
    ).toBeTruthy();
  });
});
