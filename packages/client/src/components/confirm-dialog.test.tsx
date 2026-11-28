import type { ComponentProps } from "react";
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { deferred } from "@/test/backend";
import { renderWith } from "@/test/render";

type Props = Partial<ComponentProps<typeof ConfirmDialog>>;

function renderDialog(props: Props = {}) {
  const onOpenChange = vi.fn();
  const onConfirm = vi.fn();
  const rendered = renderWith(
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
      title="Ban Steve?"
      description="They will be kicked from every server."
      confirmLabel="Ban"
      {...props}
    />,
  );
  return { ...rendered, onOpenChange, onConfirm };
}

function button(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: new RegExp(`^${name} ?(Loading)?$`),
  });
}

describe("ConfirmDialog", () => {
  it("asks the question with its description", () => {
    renderDialog();

    expect(
      screen.getByRole("alertdialog", { name: "Ban Steve?" }),
    ).toBeTruthy();
    expect(
      screen.getByText("They will be kicked from every server."),
    ).toBeTruthy();
  });

  it("closes right away after a confirm that does not wait", async () => {
    const { user, onConfirm, onOpenChange } = renderDialog();

    await user.click(button("Ban"));

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("stays open and busy until the confirm settles, then closes", async () => {
    const pending = deferred<void>();
    const { user, onOpenChange } = renderDialog({
      onConfirm: () => pending.promise,
    });

    await user.click(button("Ban"));

    expect(button("Ban").disabled).toBe(true);
    expect(button("Cancel").disabled).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();

    pending.resolve();

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("stays open after a confirm that fails so it can be tried again", async () => {
    const pending = deferred<void>();
    const { user, onOpenChange } = renderDialog({
      onConfirm: () => pending.promise,
    });

    await user.click(button("Ban"));
    pending.reject(new Error("Server said no"));

    await waitFor(() => expect(button("Ban").disabled).toBe(false));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("confirms only once while the first confirm is still running", async () => {
    const pending = deferred<void>();
    const onConfirm = vi.fn(() => pending.promise);
    const { user } = renderDialog({ onConfirm });

    await user.click(button("Ban"));
    await user.click(button("Ban"));
    pending.resolve();

    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("ignores Escape while the confirm is running", async () => {
    const pending = deferred<void>();
    const { user, onOpenChange } = renderDialog({
      onConfirm: () => pending.promise,
    });

    await user.click(button("Ban"));
    await user.keyboard("{Escape}");

    expect(onOpenChange).not.toHaveBeenCalled();
    pending.resolve();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("closes with the cancel button", async () => {
    const { user, onOpenChange, onConfirm } = renderDialog({
      cancelLabel: "Keep them",
    });

    await user.click(button("Keep them"));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("holds the confirm button while it is disabled", () => {
    renderDialog({ confirmDisabled: true });

    expect(button("Ban").disabled).toBe(true);
  });

  it("only confirms once the token is typed exactly", async () => {
    const { user, onConfirm } = renderDialog({ confirmToken: "Steve" });

    const field = screen.getByRole("textbox", {
      name: "Type Steve to confirm",
    });
    expect(button("Ban").disabled).toBe(true);

    await user.type(field, "steve");
    expect(button("Ban").disabled).toBe(true);

    await user.clear(field);
    await user.type(field, "Steve");
    expect(button("Ban").disabled).toBe(false);

    await user.click(button("Ban"));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("shows extra content between the question and the buttons", () => {
    renderDialog({ children: <p>Reason: griefing</p> });

    expect(screen.getByText("Reason: griefing")).toBeTruthy();
  });
});
