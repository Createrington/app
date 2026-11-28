import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import type { OnlinePlayer } from "@/contexts/player-data/types";
import type { RouterOutput } from "@/lib/trpc";
import type { Answers, Backend } from "@/test/backend";
import { ADMIN, PLAYER, renderWith, type RenderOptions } from "@/test/render";

type Account = RouterOutput["user"]["account"]["me"];
type WorkshopEnabled = RouterOutput["user"]["workshops"]["isEnabled"];
type GalleryEnabled = RouterOutput["public"]["gallery"]["isEnabled"];

function accountOf(isOwner: boolean): Account {
  return {
    discordId: ADMIN.discordId,
    discordUsername: ADMIN.username,
    discordAvatar: null,
    minecraftUuid: ADMIN.minecraftUuid,
    minecraftUsername: ADMIN.minecraftUsername,
    role: ADMIN.role,
    isOwner,
    createdAt: "2025-01-01T00:00:00.000Z",
  };
}

function answersOf({
  owner = false,
  workshop = false,
  gallery = false,
}: { owner?: boolean; workshop?: boolean; gallery?: boolean } = {}): Answers {
  return {
    "user.account.me": accountOf(owner),
    "user.workshops.isEnabled": { enabled: workshop } satisfies WorkshopEnabled,
    "public.gallery.isEnabled": { enabled: gallery } satisfies GalleryEnabled,
  };
}

function onlinePlayer(uuid: string, username: string): OnlinePlayer {
  return {
    uuid,
    username,
    serverId: 1,
    sessionStart: new Date("2026-11-28T10:00:00.000Z"),
    sessionDuration: 600,
  };
}

async function galleryAsked(backend: Backend) {
  await waitFor(() =>
    expect(backend.routes()).toContain("public.gallery.isEnabled"),
  );
}

function renderSidebar(options: RenderOptions) {
  return renderWith(
    <SidebarProvider>
      <AppSidebar />
    </SidebarProvider>,
    options,
  );
}

describe("AppSidebar", () => {
  it("offers a signed-out visitor the Discord login", async () => {
    const { user, auth, backend } = renderSidebar({
      answers: { "public.gallery.isEnabled": { enabled: false } },
    });

    await user.click(
      screen.getByRole("button", { name: /Login with Discord/ }),
    );

    expect(auth.login).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(backend.routes()).toEqual(["public.gallery.isEnabled"]),
    );
  });

  it("lists the public pages", async () => {
    const { backend } = renderSidebar({
      answers: { "public.gallery.isEnabled": { enabled: false } },
    });

    expect(
      screen.getByRole("link", { name: "Home" }).getAttribute("href"),
    ).toBe("/");
    expect(
      screen.getByRole("link", { name: "Leaderboards" }).getAttribute("href"),
    ).toBe("/leaderboards");
    await galleryAsked(backend);
  });

  it("adds the gallery once it is turned on", async () => {
    renderSidebar({
      answers: { "public.gallery.isEnabled": { enabled: true } },
    });

    expect(
      (await screen.findByRole("link", { name: "Gallery" })).getAttribute(
        "href",
      ),
    ).toBe("/gallery");
  });

  it("adds the workshop for a signed-in player once it is turned on", async () => {
    renderSidebar({ user: PLAYER, answers: answersOf({ workshop: true }) });

    expect(
      (await screen.findByRole("link", { name: "Workshop" })).getAttribute(
        "href",
      ),
    ).toBe("/workshop");
    expect(screen.getByRole("button", { name: /Discord: steve/ })).toBeTruthy();
  });

  it("gives an admin the admin section", async () => {
    const { backend } = renderSidebar({ user: ADMIN, answers: answersOf() });

    expect(screen.getByRole("button", { name: "Admin" })).toBeTruthy();
    await waitFor(() => expect(backend.routes()).toContain("user.account.me"));
    expect(screen.queryByRole("button", { name: "Owner" })).toBeNull();
  });

  it("gives the owner the owner section", async () => {
    renderSidebar({ user: ADMIN, answers: answersOf({ owner: true }) });

    expect(await screen.findByRole("button", { name: "Owner" })).toBeTruthy();
  });

  it("counts the players online next to the players page", async () => {
    const { backend } = renderSidebar({
      answers: { "public.gallery.isEnabled": { enabled: false } },
      players: [onlinePlayer("a", "Steve"), onlinePlayer("b", "Alex")],
    });

    expect(screen.getByRole("link", { name: "Players 2" })).toBeTruthy();
    await galleryAsked(backend);
  });
});
