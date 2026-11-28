import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  ConfirmActionDialog,
  type ConfirmActionTarget,
} from "@/features/admin/workshop/workshop-admin-detail/components/ConfirmActionDialog";
import { ADMIN, renderWith } from "@/test/render";

const APPROVE: ConfirmActionTarget = {
  kind: "review",
  workshopModId: 1,
  name: "Create",
  status: "pending",
  action: "approve",
};

function renderDialog(target: ConfirmActionTarget | null) {
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  const rendered = renderWith(
    <ConfirmActionDialog
      target={target}
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
    />,
    { user: ADMIN },
  );
  return { ...rendered, onConfirm, onOpenChange };
}

describe("ConfirmActionDialog", () => {
  it("names the step the mod is about to take", () => {
    renderDialog({ ...APPROVE, status: "testing" });

    expect(
      screen.getByRole("alertdialog", {
        name: "Approve Create for the next update?",
      }),
    ).toBeTruthy();
    expect(
      screen.getByText(/queues the mod for the next release/),
    ).toBeTruthy();
  });

  it("describes adding a project to the workshop", () => {
    renderDialog({ kind: "add", projectId: 5, name: "Sodium" });

    expect(
      screen.getByRole("alertdialog", { name: "Add Sodium to the workshop?" }),
    ).toBeTruthy();
  });

  it("falls back to a generic title for a step it has no copy for", () => {
    renderDialog({ ...APPROVE, status: "in_pack", action: "start_testing" });

    expect(
      screen.getByRole("alertdialog", { name: "Start testing Create?" }),
    ).toBeTruthy();
  });

  it("confirms and passes on whether to stop asking", async () => {
    const { user, onConfirm, rerender } = renderDialog(APPROVE);

    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirm).toHaveBeenLastCalledWith(APPROVE, false);

    rerender(
      <ConfirmActionDialog
        target={null}
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
      />,
    );
    rerender(
      <ConfirmActionDialog
        target={APPROVE}
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
      />,
    );
    await user.click(
      screen.getByRole("checkbox", {
        name: "Don't ask again for this session",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(onConfirm).toHaveBeenLastCalledWith(APPROVE, true);
  });
});
