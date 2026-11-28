import type { ReactNode } from "react";
import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { renderWith } from "@/test/render";

function ShownRect() {
  return { length: 1 } as DOMRectList;
}

beforeEach(() => {
  vi.spyOn(Element.prototype, "getClientRects").mockImplementation(ShownRect);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function EditDialog({ children }: { children: ReactNode }) {
  return (
    <Dialog open onOpenChange={vi.fn()}>
      <DialogContent>
        <DialogTitle>Edit player</DialogTitle>
        <DialogDescription>Change the details.</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}

describe("Dialog", () => {
  it("puts the cursor in the first text field when it opens", async () => {
    renderWith(
      <EditDialog>
        <input aria-label="Nickname" />
        <button type="button">Save</button>
      </EditDialog>,
    );

    const field = screen.getByRole("textbox", { name: "Nickname" });
    await waitFor(() => expect(document.activeElement).toBe(field));
  });

  it("focuses the dialog itself rather than a button first in line", async () => {
    renderWith(
      <EditDialog>
        <button type="button">Delete</button>
        <input aria-label="Nickname" />
      </EditDialog>,
    );

    const dialog = screen.getByRole("dialog", { name: "Edit player" });
    await waitFor(() => expect(document.activeElement).toBe(dialog));
  });

  it("skips a disabled field and focuses the next text field", async () => {
    renderWith(
      <EditDialog>
        <input aria-label="Locked" disabled />
        <textarea aria-label="Notes" />
      </EditDialog>,
    );

    const notes = screen.getByRole("textbox", { name: "Notes" });
    await waitFor(() => expect(document.activeElement).toBe(notes));
  });

  it("closes from its close button", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWith(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Edit player</DialogTitle>
          <DialogDescription>Change the details.</DialogDescription>
        </DialogContent>
      </Dialog>,
    );

    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("AlertDialog", () => {
  it("focuses the dialog rather than its confirm button", async () => {
    renderWith(
      <AlertDialog open onOpenChange={vi.fn()}>
        <AlertDialogContent>
          <AlertDialogTitle>Delete the backup?</AlertDialogTitle>
          <AlertDialogDescription>It cannot be undone.</AlertDialogDescription>
          <AlertDialogAction>Delete</AlertDialogAction>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
        </AlertDialogContent>
      </AlertDialog>,
    );

    const dialog = screen.getByRole("alertdialog", {
      name: "Delete the backup?",
    });
    await waitFor(() => expect(document.activeElement).toBe(dialog));
  });

  it("puts the cursor in a text field it holds", async () => {
    renderWith(
      <AlertDialog open onOpenChange={vi.fn()}>
        <AlertDialogContent>
          <AlertDialogTitle>Delete the backup?</AlertDialogTitle>
          <AlertDialogDescription>Type the name.</AlertDialogDescription>
          <input aria-label="Backup name" />
          <AlertDialogAction>Delete</AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>,
    );

    const field = screen.getByRole("textbox", { name: "Backup name" });
    await waitFor(() => expect(document.activeElement).toBe(field));
  });
});
