import type { ComponentProps } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FormDialog } from "@/components/form-dialog";
import { renderWith } from "@/test/render";

type Props = Partial<ComponentProps<typeof FormDialog>>;

function renderDialog(props: Props = {}) {
  const onClose = vi.fn();
  const onConfirm = vi.fn();
  const rendered = renderWith(
    <FormDialog
      open
      onClose={onClose}
      onConfirm={onConfirm}
      title="Rename server"
      description="Pick a name players will see."
      confirmLabel="Save"
      {...props}
    >
      <label>
        Name
        <input name="name" />
      </label>
    </FormDialog>,
  );
  return { ...rendered, onClose, onConfirm };
}

function button(name: string): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: new RegExp(`^${name} ?(Loading)?$`),
  });
}

describe("FormDialog", () => {
  it("shows the title, the description and the fields", () => {
    renderDialog();

    expect(screen.getByRole("dialog", { name: "Rename server" })).toBeTruthy();
    expect(screen.getByText("Pick a name players will see.")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Name" })).toBeTruthy();
  });

  it("confirms with the confirm button", async () => {
    const { user, onConfirm, onClose } = renderDialog();

    await user.click(button("Save"));

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes with the cancel button", async () => {
    const { user, onClose, onConfirm } = renderDialog({ cancelLabel: "Back" });

    await user.click(button("Back"));

    expect(onClose).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("closes on Escape", async () => {
    const { user, onClose } = renderDialog();

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalled();
  });

  it("does not confirm while it is disabled", async () => {
    const { user, onConfirm } = renderDialog({ disabled: true });

    expect(button("Save").disabled).toBe(true);
    await user.click(button("Save"));

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("holds both buttons while it is saving", () => {
    renderDialog({ loading: true });

    expect(button("Cancel").disabled).toBe(true);
    expect(button("Save").disabled).toBe(true);
    expect(button("Save").getAttribute("aria-busy")).toBe("true");
  });

  it("confirms when the form is submitted with Enter", async () => {
    const { user, onConfirm } = renderDialog({ asForm: true });

    await user.type(
      screen.getByRole("textbox", { name: "Name" }),
      "Main{Enter}",
    );

    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("does not confirm a submitted form while it is disabled", async () => {
    const { user, onConfirm } = renderDialog({ asForm: true, disabled: true });

    await user.type(
      screen.getByRole("textbox", { name: "Name" }),
      "Main{Enter}",
    );

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("does not confirm a submitted form while it is saving", async () => {
    const { user, onConfirm } = renderDialog({ asForm: true, loading: true });

    await user.type(
      screen.getByRole("textbox", { name: "Name" }),
      "Main{Enter}",
    );

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("renders nothing while closed", () => {
    renderDialog({ open: false });

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
