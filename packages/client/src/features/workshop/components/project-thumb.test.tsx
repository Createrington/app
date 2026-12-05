import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProjectThumb } from "@/features/workshop/components/project-thumb";
import { renderWith } from "@/test/render";

describe("ProjectThumb", () => {
  it("shows the project's thumbnail", () => {
    const { container } = renderWith(
      <ProjectThumb
        name="Create"
        thumbnailUrl="https://cdn.example/create.png"
        className="size-8"
      />,
    );

    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "https://cdn.example/create.png",
    );
  });

  it("falls back to the initials without a thumbnail", () => {
    renderWith(
      <ProjectThumb
        name="Steam Rails"
        thumbnailUrl={null}
        className="size-8"
        title="Steam Rails"
      />,
    );

    expect(screen.getByTitle("Steam Rails").textContent).toBe("SR");
  });
});
