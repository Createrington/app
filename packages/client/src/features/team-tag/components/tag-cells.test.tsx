import { useState } from "react";
import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TagCells } from "@/features/team-tag/components/tag-cells";
import { renderWith } from "@/test/render";

function Editor({ initial }: { initial: string }) {
  const [tag, setTag] = useState(initial);
  return (
    <>
      <TagCells tag={tag} onChange={setTag} />
      <output>{tag}</output>
    </>
  );
}

function input() {
  return screen.getByRole("textbox", { name: "Tag, 4 letters or digits" });
}

function tag() {
  return screen.getByRole("status").textContent;
}

describe("TagCells", () => {
  it("shows each character of the tag in its own cell", () => {
    renderWith(<Editor initial="RAIL" />);

    for (const char of ["R", "A", "I", "L"]) {
      expect(screen.getByText(char)).toBeTruthy();
    }
  });

  it("upper cases what is typed and drops anything but letters and digits", async () => {
    const { user } = renderWith(<Editor initial="" />);
    act(() => input().focus());

    await user.keyboard("r-a 1");

    expect(tag()).toBe("RA1");
  });

  it("stops at four characters", async () => {
    const { user } = renderWith(<Editor initial="" />);
    act(() => input().focus());

    await user.keyboard("railway");

    expect(tag()).toHaveLength(4);
    expect(tag()).toMatch(/^RAI/);
  });

  it("overwrites the last cell when typing into a full tag", async () => {
    const { user } = renderWith(<Editor initial="CRTN" />);
    act(() => input().focus());

    await user.keyboard("x");

    expect(tag()).toBe("CRTX");
  });

  it("deletes the last character with backspace", async () => {
    const { user } = renderWith(<Editor initial="CRTN" />);
    act(() => input().focus());

    await user.keyboard("{Backspace}");

    expect(tag()).toBe("CRT");
  });

  it("replaces the whole tag with a pasted one", async () => {
    const { user } = renderWith(<Editor initial="AB" />);
    act(() => input().focus());

    await user.paste("zinc-plate");

    expect(tag()).toBe("ZINC");
  });

  it("flags the field until the tag is four characters", async () => {
    const { user } = renderWith(<Editor initial="RAI" />);
    expect(input().getAttribute("aria-invalid")).toBe("true");
    act(() => input().focus());

    await user.keyboard("L");

    expect(tag()).toBe("RAIL");
    expect(input().getAttribute("aria-invalid")).toBe("false");
  });
});
