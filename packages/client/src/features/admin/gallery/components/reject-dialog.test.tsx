import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RejectDialog } from "@/features/admin/gallery/components/reject-dialog";
import { ADMIN, renderWith } from "@/test/render";

describe("RejectDialog", () => {
  it("rejects with the note the admin typed", async () => {
    const onConfirm = vi.fn(() => Promise.resolve());
    const { user } = renderWith(
      <RejectDialog
        open
        onOpenChange={vi.fn()}
        authorName="Steve"
        onConfirm={onConfirm}
      />,
      { user: ADMIN },
    );

    expect(screen.getByText(/The submission by Steve/)).toBeTruthy();
    await user.type(screen.getByLabelText("Note"), "Blurry");
    await user.click(screen.getByRole("button", { name: "Reject" }));

    expect(onConfirm).toHaveBeenCalledWith("Blurry");
  });

  it("starts with an empty note each time it opens", async () => {
    const props = {
      onOpenChange: vi.fn(),
      authorName: "Steve",
      onConfirm: vi.fn(() => Promise.resolve()),
    };
    const { user, rerender } = renderWith(<RejectDialog open {...props} />, {
      user: ADMIN,
    });
    await user.type(screen.getByLabelText("Note"), "Blurry");

    rerender(<RejectDialog open={false} {...props} />);
    rerender(<RejectDialog open {...props} />);

    expect(screen.getByLabelText("Note")).toHaveProperty("value", "");
  });
});
