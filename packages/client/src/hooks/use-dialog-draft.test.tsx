import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useDialogDraft } from "@/hooks/use-dialog-draft";
import { renderHookWith } from "@/test/render";

describe("useDialogDraft", () => {
  it("merges patches into the draft, from values or from the previous draft", () => {
    const { result } = renderHookWith(() =>
      useDialogDraft(true, { name: "", count: 1 }),
    );

    act(() => result.current[1]({ name: "Spawn" }));
    act(() => result.current[1]((prev) => ({ count: prev.count + 1 })));

    expect(result.current[0]).toEqual({ name: "Spawn", count: 2 });
  });

  it("starts fresh each time the dialog opens", () => {
    let open = true;
    let initial = { name: "Spawn" };
    const { result, rerender } = renderHookWith(() =>
      useDialogDraft(open, initial),
    );
    act(() => result.current[1]({ name: "Edited" }));

    open = false;
    rerender();
    expect(result.current[0]).toEqual({ name: "Edited" });

    initial = { name: "Market" };
    open = true;
    rerender();
    expect(result.current[0]).toEqual({ name: "Market" });
  });

  it("keeps the draft while the dialog stays open, even when the initial value changes", () => {
    let initial = { name: "Spawn" };
    const { result, rerender } = renderHookWith(() =>
      useDialogDraft(true, initial),
    );
    act(() => result.current[1]({ name: "Edited" }));

    initial = { name: "Refetched" };
    rerender();

    expect(result.current[0]).toEqual({ name: "Edited" });
  });

  it("builds the draft lazily from a function only when it opens", () => {
    let open = false;
    const init = vi.fn(() => ({ name: "Fresh" }));
    const { result, rerender } = renderHookWith(() =>
      useDialogDraft(open, init),
    );
    expect(init).toHaveBeenCalledTimes(1);

    rerender();
    expect(init).toHaveBeenCalledTimes(1);

    open = true;
    rerender();
    expect(init).toHaveBeenCalledTimes(2);
    expect(result.current[0]).toEqual({ name: "Fresh" });
  });
});
