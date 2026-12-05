import { Suspense } from "react";
import { screen, within } from "@testing-library/react";
import { useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TopRoleHero } from "@/features/leaderboards/components/top-role-hero";
import type { RouterOutput } from "@/lib/trpc";
import { renderWith } from "@/test/render";

type Hero = RouterOutput["public"]["leaderboards"]["hero"];

const DAY_MS = 24 * 60 * 60 * 1000;

const HERO: Hero = [
  {
    roleKey: "the_unrivaled",
    label: "The Unrivaled",
    metric: "records",
    pose: "idle",
    holder: {
      minecraftUuid: "11111111-1111-4111-8111-111111111111",
      minecraftUsername: "Recordkeeper",
      value: 87,
      heldSince: new Date(Date.now() - 5 * DAY_MS).toISOString(),
      imageUrl: "https://cdn.example/unrivaled.png",
      outlineImageUrl: "https://cdn.example/unrivaled-outline.png",
    },
  },
  {
    roleKey: "the_sleepless",
    label: "The Sleepless",
    metric: "playtime",
    pose: "idle",
    holder: null,
  },
  {
    roleKey: "capitalist",
    label: "Capitalist",
    metric: "balance",
    pose: "idle",
    holder: {
      minecraftUuid: "22222222-2222-4222-8222-222222222222",
      minecraftUsername: "Moneybags",
      value: 2_500_000,
      heldSince: new Date().toISOString(),
      imageUrl: null,
      outlineImageUrl: null,
    },
  },
];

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
}

function Hero() {
  const location = useLocation();
  return (
    <Suspense fallback={<p>Loading hero</p>}>
      <TopRoleHero />
      <p data-testid="search">{location.search}</p>
    </Suspense>
  );
}

function renderHero(hero: Hero = HERO) {
  return renderWith(<Hero />, {
    path: "/leaderboards",
    answers: { "public.leaderboards.hero": hero },
  });
}

function caption(name: string) {
  return screen.getByText(name).closest("figcaption")!;
}

describe("TopRoleHero", () => {
  beforeEach(() => {
    loadImagesInstantly();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("crowns each title holder with their metric", async () => {
    renderHero();

    expect(await screen.findByText("Recordkeeper")).toBeTruthy();
    expect(
      within(caption("Recordkeeper")).getByText("87 records"),
    ).toBeTruthy();
    expect(
      within(caption("Recordkeeper")).getByText("held for 5 days"),
    ).toBeTruthy();
    expect(within(caption("Moneybags")).getByText("$2,500,000")).toBeTruthy();
    expect(
      within(caption("Moneybags")).getByText("held since today"),
    ).toBeTruthy();
  });

  it("shows an unclaimed title with its tagline", async () => {
    renderHero();

    expect(await screen.findByText("Nobody yet")).toBeTruthy();
    expect(
      within(caption("Nobody yet")).getByText(
        "Most hours played across every season",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Unclaimed")).toBeTruthy();
  });

  it("uses the pre-rendered figure of a holder", async () => {
    renderHero();

    const figure = await screen.findByRole("img", {
      name: "Recordkeeper, The Unrivaled",
    });
    expect(figure.getAttribute("src")).toBe(
      "https://cdn.example/unrivaled.png",
    );
  });

  it("counts down to the next crowning", async () => {
    renderHero();

    expect(
      await screen.findByText(
        /The crowns are awarded again at midnight UTC, in /,
      ),
    ).toBeTruthy();
  });

  it("opens the board of a title when its holder is clicked", async () => {
    const { user } = renderHero();

    await user.click(
      await screen.findByRole("button", {
        name: "Show the wealth leaderboard, led by Moneybags",
      }),
    );

    expect(screen.getByTestId("search").textContent).toBe("?board=balance");
  });

  it("leaves the default board out of the address", async () => {
    const { user } = renderHero();

    await user.click(
      await screen.findByRole("button", {
        name: "Show the records leaderboard, led by Recordkeeper",
      }),
    );

    expect(screen.getByTestId("search").textContent).toBe("");
  });
});
