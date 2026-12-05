import { screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { RenderProfile } from "@createrington/shared/render";
import { ProfileRender } from "@/features/render/profile-render";
import { SidebarProvider } from "@/components/ui/sidebar";
import { renderWith } from "@/test/render";

function loadImagesInstantly() {
  const src = Object.getOwnPropertyDescriptor(
    HTMLImageElement.prototype,
    "src",
  )!;
  vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(
    function (this: HTMLImageElement, value: string) {
      src.set!.call(this, value);
      queueMicrotask(() => this.dispatchEvent(new Event("load")));
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
}

const PROFILE: RenderProfile = {
  username: "Steve",
  uuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  tagCode: "CRP1:R:RAIL:2D5B8A:FFE49A",
  online: true,
  cashBalance: "12345.5",
  playtime: "250h 15m",
  playtimeSeconds: 900900,
  sessions: 1200,
  memberSince: "2025-03-15",
  blocksMined: 54321,
  mobsKilled: 987,
  deaths: 12,
  distanceKm: 4321,
};

function pill(label: string) {
  return screen.getByText(label).parentElement!.textContent;
}

function renderProfile(profile: RenderProfile = PROFILE) {
  return renderWith(<ProfileRender />, {
    path: "/render/profile?player=Steve",
    answers: { "GET /api/render/profile": profile },
  });
}

describe("ProfileRender", () => {
  beforeAll(() => {
    loadImagesInstantly();
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("shows the player's stats", async () => {
    const { backend } = renderProfile();

    expect(await screen.findByRole("heading", { name: "Steve" })).toBeTruthy();
    expect(pill("Balance")).toBe("Balance$12,345.50");
    expect(pill("Playtime")).toBe("Playtime250h 15m");
    expect(pill("Sessions")).toBe("Sessions1,200");
    expect(pill("Member Since")).toBe("Member SinceMar 15, 2025");
    expect(pill("Blocks Mined")).toBe("Blocks Mined54,321");
    expect(pill("Mobs Killed")).toBe("Mobs Killed987");
    expect(pill("Deaths")).toBe("Deaths12");
    expect(pill("Traveled")).toBe("Traveled4,321 km");
    const query = backend.inputsOf(
      "GET /api/render/profile",
    )[0] as URLSearchParams;
    expect(query.get("player")).toBe("Steve");
  });

  it("shows the player's skin in a pose", async () => {
    renderProfile();

    const skin = await screen.findByRole("img", { name: "Steve" });
    expect(skin.getAttribute("src")).toContain(PROFILE.uuid);
  });

  it("says whether the player is online", async () => {
    renderProfile({ ...PROFILE, online: false });

    expect(await screen.findByText("Offline")).toBeTruthy();
  });

  it("refuses a render with no player", () => {
    const { container } = renderWith(
      <SidebarProvider>
        <ProfileRender />
      </SidebarProvider>,
      {
        path: "/render/profile",
        answers: { "public.gallery.isEnabled": { enabled: false } },
      },
    );

    expect(container.querySelector("#render-unavailable")).toBeTruthy();
  });
});
