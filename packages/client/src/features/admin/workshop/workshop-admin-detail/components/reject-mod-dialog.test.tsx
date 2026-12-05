import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RejectModDialog } from "@/features/admin/workshop/workshop-admin-detail/components/reject-mod-dialog";
import type { RejectTarget } from "@/features/admin/workshop/workshop-admin-detail/types";
import { ADMIN, renderWith } from "@/test/render";

function renderDialog(target: RejectTarget) {
  const onReject = vi.fn();
  const rendered = renderWith(
    <RejectModDialog
      target={target}
      onOpenChange={vi.fn()}
      onReject={onReject}
      pending={false}
    />,
    { user: ADMIN },
  );
  return { ...rendered, onReject };
}

describe("RejectModDialog", () => {
  it("needs a reason before it rejects", async () => {
    const { user, onReject } = renderDialog({
      workshopModId: 1,
      name: "Create",
    });

    expect(screen.getByRole("dialog", { name: "Reject Create?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reject" })).toHaveProperty(
      "disabled",
      true,
    );

    await user.click(screen.getByRole("combobox", { name: "Reason" }));
    await user.click(
      await screen.findByRole("option", { name: "Incompatible" }),
    );
    await user.type(screen.getByLabelText("Note (Optional)"), "  Crashes  ");
    await user.click(screen.getByRole("button", { name: "Reject" }));

    expect(onReject).toHaveBeenCalledWith({
      workshopModId: 1,
      reason: "incompatible",
      note: "Crashes",
    });
  });

  it("starts from the current reason when editing one", async () => {
    const { user, onReject } = renderDialog({
      workshopModId: 2,
      name: "Sodium",
      reason: "on_hold",
      note: null,
    });

    expect(screen.getByRole("combobox", { name: "Reason" }).textContent).toBe(
      "On hold",
    );
    await user.click(screen.getByRole("button", { name: "Reject" }));

    expect(onReject).toHaveBeenCalledWith({
      workshopModId: 2,
      reason: "on_hold",
      note: undefined,
    });
  });
});
