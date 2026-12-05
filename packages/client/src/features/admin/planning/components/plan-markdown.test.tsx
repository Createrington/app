import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlanMarkdown } from "@/features/admin/planning/components/plan-markdown";
import { ADMIN, renderWith } from "@/test/render";

describe("PlanMarkdown", () => {
  it("opens links in a new tab", () => {
    renderWith(
      <PlanMarkdown text="See [the wiki](https://wiki.example/shops)" />,
      { user: ADMIN },
    );

    const link = screen.getByRole("link", { name: "the wiki" });
    expect(link.getAttribute("href")).toBe("https://wiki.example/shops");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("renders tables and task lists from github markdown", () => {
    renderWith(
      <PlanMarkdown
        text={"| Item | Price |\n| --- | --- |\n| Iron | 5 |\n\n- [x] Agreed"}
      />,
      { user: ADMIN },
    );

    expect(screen.getByRole("cell", { name: "Iron" })).toBeTruthy();
    expect(screen.getByRole("checkbox")).toHaveProperty("checked", true);
  });

  it("keeps single line breaks", () => {
    const { container } = renderWith(
      <PlanMarkdown text={"First line\nSecond line"} />,
      { user: ADMIN },
    );

    expect(container.querySelectorAll("br")).toHaveLength(1);
  });
});
