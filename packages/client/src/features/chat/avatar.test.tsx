import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Avatar } from "@/features/chat/avatar";
import { renderWith } from "@/test/render";

describe("Avatar", () => {
  it("shows the picture when there is one", () => {
    renderWith(
      <Avatar url="https://cdn.discordapp.com/steve.png" name="Steve" />,
    );

    expect(screen.getByRole("img", { name: "Steve" })).toBeTruthy();
  });

  it("shows up to two initials when there is no picture", () => {
    renderWith(<Avatar name="steve the builder" />);

    expect(screen.getByText("ST")).toBeTruthy();
  });

  it("falls back to initials when the picture fails to load", () => {
    renderWith(
      <Avatar url="https://cdn.discordapp.com/gone.png" name="Alex" />,
    );

    fireEvent.error(screen.getByRole("img", { name: "Alex" }));

    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("A")).toBeTruthy();
  });
});
