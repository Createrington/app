import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NavUser } from "@/components/nav-user";
import { SidebarProvider } from "@/components/ui/sidebar";
import type { User } from "@/contexts/auth";
import { ADMIN, PLAYER, renderWith } from "@/test/render";

function renderMenu(user: User) {
  return renderWith(
    <SidebarProvider>
      <NavUser user={user} />
    </SidebarProvider>,
    { user },
  );
}

async function openMenu(user: ReturnType<typeof renderMenu>["user"]) {
  await user.click(screen.getByRole("button", { name: /Discord:/ }));
  return screen.findByRole("menu");
}

describe("NavUser", () => {
  it("shows who is signed in on the trigger", () => {
    renderMenu(PLAYER);

    expect(
      screen.getByRole("button", { name: /Steve.*Discord: steve/ }),
    ).toBeTruthy();
  });

  it("signs a member in as a member with the account pages", async () => {
    const { user } = renderMenu(PLAYER);

    await openMenu(user);

    expect(screen.getByText("Member")).toBeTruthy();
    expect(
      screen.getByRole("menuitem", { name: "Team tag" }).getAttribute("href"),
    ).toBe("/team-tag");
    expect(screen.queryByRole("menuitem", { name: "Admin Panel" })).toBeNull();
  });

  it("gives an admin the admin pages", async () => {
    const { user } = renderMenu(ADMIN);

    await openMenu(user);

    expect(
      screen
        .getByRole("menuitem", { name: "Admin Panel" })
        .getAttribute("href"),
    ).toBe("/admin/dashboard");
    expect(
      screen.getByRole("menuitem", { name: "Changelog" }).getAttribute("href"),
    ).toBe("/admin/changelog");
  });

  it("logs out", async () => {
    const { user, auth } = renderMenu(PLAYER);

    await openMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Log out" }));

    expect(auth.logout).toHaveBeenCalledOnce();
  });

  it("shows the app version", async () => {
    const { user } = renderMenu(PLAYER);

    await openMenu(user);

    expect(screen.getByText(`v${__APP_VERSION__}`)).toBeTruthy();
  });
});
