import { useRef } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClearButton } from "@/features/workshop/components/clear-button";
import { renderWith } from "@/test/render";

function Search({ onClear }: { onClear: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={inputRef} aria-label="Search" />
      <ClearButton inputRef={inputRef} onClick={onClear} />
    </>
  );
}

describe("ClearButton", () => {
  it("clears the search and puts the cursor back in the box", async () => {
    const onClear = vi.fn();
    const { user } = renderWith(<Search onClear={onClear} />);

    await user.click(screen.getByRole("button", { name: "Clear search" }));

    expect(onClear).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Search" }),
    );
  });
});
