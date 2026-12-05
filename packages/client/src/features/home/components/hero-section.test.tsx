import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ServerStatus } from "@createrington/shared/socket";
import { HERO_IMAGES } from "@/features/home/data";
import { HeroSection } from "@/features/home/components/hero-section";
import { PLAYER, renderWith } from "@/test/render";

const MAIN: ServerStatus = {
  serverId: 1,
  serverName: "Rails 'n Sails",
  serverSlug: "main",
  online: true,
  maintenance: false,
  scheduledMaintenance: null,
  playerCount: 3,
  maxPlayers: 20,
  lastUpdate: "2026-11-28T12:00:00.000Z",
};

function heroImages() {
  return [...document.querySelectorAll("img")].filter((image) =>
    HERO_IMAGES.includes(image.getAttribute("src") ?? ""),
  );
}

describe("HeroSection", () => {
  it("invites a signed-out visitor to apply", () => {
    renderWith(<HeroSection />, { user: null });

    expect(
      screen.getByRole("link", { name: "Apply" }).getAttribute("href"),
    ).toBe("/apply-to-join");
  });

  it("offers the modpack download to a signed-in player", () => {
    renderWith(<HeroSection />, { user: PLAYER });

    const download = screen.getByRole("link", { name: "Download Modpack" });
    expect(download.getAttribute("href")).toMatch(/curseforge\.com/);
    expect(download.getAttribute("target")).toBe("_blank");
  });

  it("shows whether the main server is online", () => {
    const { unmount } = renderWith(<HeroSection />, { servers: [MAIN] });
    expect(screen.getByText("Online")).toBeTruthy();
    unmount();

    renderWith(<HeroSection />, { servers: [{ ...MAIN, online: false }] });
    expect(screen.getByText("Offline")).toBeTruthy();
  });

  it("shows maintenance instead of online while the server is in maintenance", () => {
    renderWith(<HeroSection />, { servers: [{ ...MAIN, maintenance: true }] });

    expect(screen.getByText("Maintenance")).toBeTruthy();
    expect(screen.queryByText("Online")).toBeNull();
  });

  it("shows no status while the server list is loading", () => {
    renderWith(<HeroSection />, { serversLoading: true });

    expect(screen.queryByText("Offline")).toBeNull();
    expect(screen.queryByText("Online")).toBeNull();
  });

  it("says the status is unavailable when the main server is unknown", () => {
    renderWith(<HeroSection />);

    expect(screen.getByText("Status unavailable")).toBeTruthy();
  });

  it("loads the other hero images only after the first one", () => {
    renderWith(<HeroSection />);

    expect(heroImages()).toHaveLength(1);
    fireEvent.load(heroImages()[0]);

    expect(heroImages()).toHaveLength(HERO_IMAGES.length);
  });

  it("still loads the other hero images when the first one fails", () => {
    renderWith(<HeroSection />);

    fireEvent.error(heroImages()[0]);

    expect(heroImages()).toHaveLength(HERO_IMAGES.length);
  });
});
