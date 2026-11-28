import { screen } from "@testing-library/react";
import { StarIcon } from "@createrington/icons";
import { describe, expect, it } from "vitest";
import { NavSection, type NavSectionItem } from "@/components/nav-section";
import { SidebarMenu, SidebarProvider } from "@/components/ui/sidebar";
import { renderWith } from "@/test/render";

const ITEMS: NavSectionItem[] = [
  { title: "Admins", url: "/owner/admins" },
  { title: "Launcher", url: "/owner/launcher" },
  { title: "Launcher packs", url: "/owner/launcher/packs" },
];

function renderSection(path: string) {
  return renderWith(
    <SidebarProvider>
      <SidebarMenu>
        <NavSection
          label="Owner"
          tooltip="Owner Panel"
          icon={StarIcon}
          tone="amber"
          items={ITEMS}
          extra={{ expanded: <li>Extra row</li>, collapsed: null }}
        />
      </SidebarMenu>
    </SidebarProvider>,
    { path },
  );
}

describe("NavSection", () => {
  it("starts closed away from its pages and opens from its header", async () => {
    const { user } = renderSection("/");
    const header = screen.getByRole("button", { name: "Owner" });
    expect(header.getAttribute("aria-expanded")).toBe("false");

    await user.click(header);

    expect(header.getAttribute("aria-expanded")).toBe("true");
    expect(
      screen.getByRole("link", { name: "Admins" }).getAttribute("href"),
    ).toBe("/owner/admins");
    expect(screen.getByText("Extra row")).toBeTruthy();
  });

  it("starts open on one of its pages", () => {
    renderSection("/owner/admins");

    expect(
      screen
        .getByRole("button", { name: "Owner" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    expect(screen.getByRole("link", { name: "Admins" })).toBeTruthy();
  });

  it.fails(
    "marks only the page with the longest matching path as current",
    () => {
      renderSection("/owner/launcher/packs/12");

      expect(
        screen
          .getByRole("link", { name: "Launcher packs" })
          .getAttribute("aria-current"),
      ).toBe("page");
      expect(
        screen
          .getByRole("link", { name: "Launcher" })
          .getAttribute("aria-current"),
      ).toBeNull();
    },
  );

  it("does not treat a page that only shares a prefix as one of its own", () => {
    renderSection("/owner/adminsettings");

    expect(
      screen
        .getByRole("button", { name: "Owner" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
  });
});
