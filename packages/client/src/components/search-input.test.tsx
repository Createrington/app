import { useState } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SearchInput } from "@/components/search-input";
import { renderWith } from "@/test/render";

function Search({ onValueChange }: { onValueChange: (value: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <SearchInput
      aria-label="Search players"
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange(next);
      }}
    />
  );
}

describe("SearchInput", () => {
  it("hands back the text as it is typed", async () => {
    const onValueChange = vi.fn();
    const { user } = renderWith(<Search onValueChange={onValueChange} />);

    await user.type(
      screen.getByRole("textbox", { name: "Search players" }),
      "ste",
    );

    expect(onValueChange.mock.calls).toEqual([["s"], ["st"], ["ste"]]);
  });
});
