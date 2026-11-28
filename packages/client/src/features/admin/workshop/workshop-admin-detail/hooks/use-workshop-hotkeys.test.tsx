import { fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useWorkshopHotkeys } from "@/features/admin/workshop/workshop-admin-detail/hooks/use-workshop-hotkeys";
import type { WorkshopTabId } from "@/features/admin/workshop/workshop-admin-detail/tabs";
import { ADMIN, renderHookWith } from "@/test/render";

function setup(activeTab: WorkshopTabId) {
  const onTabChange = vi.fn();
  const onOpenGroup = vi.fn();
  renderHookWith(
    () => useWorkshopHotkeys({ activeTab, onTabChange, onOpenGroup }),
    { user: ADMIN },
  );
  return { onTabChange, onOpenGroup };
}

function press(
  key: string,
  init: KeyboardEventInit = {},
  target: Element = document.body,
) {
  fireEvent.keyDown(target, { key, ...init });
}

describe("useWorkshopHotkeys", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("steps through the mod tabs with the arrow keys, wrapping at the ends", () => {
    const { onTabChange } = setup("review");

    press("ArrowLeft");
    press("ArrowRight");

    expect(onTabChange).toHaveBeenNthCalledWith(1, "all");
    expect(onTabChange).toHaveBeenNthCalledWith(2, "approved");
  });

  it("steps through the top groups from a standalone tab", () => {
    const { onOpenGroup, onTabChange } = setup("dependencies");

    press("ArrowLeft");
    press("ArrowRight");

    expect(onOpenGroup).toHaveBeenNthCalledWith(1, "mods");
    expect(onOpenGroup).toHaveBeenNthCalledWith(2, "issues");
    expect(onTabChange).not.toHaveBeenCalled();
  });

  it("opens a group by its number", () => {
    const { onOpenGroup } = setup("review");

    press("1");
    press("5");
    press("9");

    expect(onOpenGroup.mock.calls).toEqual([["mods"], ["releases"]]);
  });

  it("ignores keys typed into a field or pressed with a modifier", () => {
    const { onOpenGroup, onTabChange } = setup("review");
    const input = document.createElement("input");
    document.body.append(input);

    press("2", {}, input);
    press("ArrowRight", { ctrlKey: true });
    press("ArrowRight", { shiftKey: true });

    expect(onOpenGroup).not.toHaveBeenCalled();
    expect(onTabChange).not.toHaveBeenCalled();
  });

  it("stays quiet while a dialog is open", () => {
    const { onTabChange } = setup("review");
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "alertdialog");
    document.body.append(dialog);

    press("ArrowRight");

    expect(onTabChange).not.toHaveBeenCalled();
  });

  it("moves focus into the table with the down arrow", () => {
    setup("review");
    const table = document.createElement("table");
    table.innerHTML =
      '<tbody><tr data-row-key="1" tabindex="0"><td>Create</td></tr></tbody>';
    document.body.append(table);

    press("ArrowDown");

    expect(document.activeElement).toBe(table.querySelector("tr"));
  });
});
