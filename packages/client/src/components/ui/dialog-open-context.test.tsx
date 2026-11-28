import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  DialogOpenContext,
  useChildrenFrozenWhileClosing,
} from "@/components/ui/dialog-open-context";

function renderFrozen(open: boolean | undefined, children: ReactNode) {
  let isOpen = open;
  const rendered = renderHook(
    ({ content }: { content: ReactNode }) =>
      useChildrenFrozenWhileClosing(content),
    {
      initialProps: { content: children },
      wrapper: ({ children: inner }) => (
        <DialogOpenContext.Provider value={isOpen}>
          {inner}
        </DialogOpenContext.Provider>
      ),
    },
  );
  return {
    ...rendered,
    update: (nextOpen: boolean | undefined, content: ReactNode) => {
      isOpen = nextOpen;
      rendered.rerender({ content });
    },
  };
}

describe("useChildrenFrozenWhileClosing", () => {
  it("passes the children through while the dialog is open", () => {
    const { result, update } = renderFrozen(true, "Editing Steve");

    update(true, "Editing Alex");

    expect(result.current).toBe("Editing Alex");
  });

  it("keeps showing the last open children while the dialog closes", () => {
    const { result, update } = renderFrozen(true, "Editing Steve");

    update(false, null);

    expect(result.current).toBe("Editing Steve");
  });

  it("shows the new children once the dialog opens again", () => {
    const { result, update } = renderFrozen(true, "Editing Steve");

    update(false, null);
    update(true, "Editing Alex");

    expect(result.current).toBe("Editing Alex");
  });

  it("passes the children through for a dialog that manages its own state", () => {
    const { result, update } = renderFrozen(undefined, "Editing Steve");

    update(undefined, "Editing Alex");

    expect(result.current).toBe("Editing Alex");
  });
});
