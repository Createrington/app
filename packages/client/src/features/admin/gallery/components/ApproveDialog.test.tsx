import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApproveDialog } from "@/features/admin/gallery/components/ApproveDialog";
import { ADMIN, renderWith } from "@/test/render";

function renderDialog(
  props: Partial<Parameters<typeof ApproveDialog>[0]> = {},
) {
  const onConfirm = vi.fn(() => Promise.resolve());
  const onOpenChange = vi.fn();
  const rendered = renderWith(
    <ApproveDialog
      open
      onOpenChange={onOpenChange}
      authorName="Steve"
      rewardAmount={250}
      capReached={false}
      onConfirm={onConfirm}
      {...props}
    />,
    { user: ADMIN },
  );
  return { ...rendered, onConfirm, onOpenChange };
}

describe("ApproveDialog", () => {
  it("names the reward that will be paid to the author", () => {
    renderDialog();

    expect(screen.getByText(/\$250 will be paid to Steve\./)).toBeTruthy();
  });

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

  it("approves and closes once the confirm succeeds", async () => {
    const { user, onConfirm, onOpenChange } = renderDialog();

    await user.click(
      screen.getByRole("button", { name: "Approve and publish" }),
    );

    expect(onConfirm).toHaveBeenCalledOnce();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
