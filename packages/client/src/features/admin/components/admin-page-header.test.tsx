import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { renderWith } from "@/test/render";

describe("AdminPageHeader", () => {
  it("links back to the nearest parent crumb", () => {
    renderWith(
      <AdminPageHeader
        trail={[
          { label: "Admin", href: "/admin" },
          { label: "Players", href: "/admin/players" },
          { label: "Steve" },
        ]}
      />,
      { path: "/admin/players/steve" },
    );

    const links = screen.getAllByRole("link", { name: "Players" });
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/admin/players",
      "/admin/players",
    ]);
  });

  it("skips a parent crumb that points at the current page", () => {
    renderWith(
      <AdminPageHeader
        trail={[
          { label: "Admin", href: "/admin" },
          { label: "Servers", href: "/admin/servers" },
          { label: "Overview" },
        ]}
      />,
      { path: "/admin/servers" },
    );

    expect(screen.getAllByRole("link", { name: "Admin" })).toHaveLength(2);
  });

  it("has no back link on a top level page", () => {
    renderWith(<AdminPageHeader trail={[{ label: "Dashboard" }]} />);

    const current = screen.getByRole("link", { name: "Dashboard" });
    expect(current.getAttribute("aria-current")).toBe("page");
    expect(current.getAttribute("href")).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });
});
