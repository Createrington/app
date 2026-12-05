import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GuideList } from "@/features/guides/guide-list";
import { renderWith } from "@/test/render";

describe("GuideList", () => {
  it("groups the guides by section and links each one", () => {
    renderWith(<GuideList />);

    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["Getting Started", "Modpacks", "Discord"]);
    const commands = screen.getByRole("link", { name: /Discord Commands/ });
    expect(commands.getAttribute("href")).toBe("/guides/discord-commands");
    expect(within(commands).getByText("5 min")).toBeTruthy();
  });
});
