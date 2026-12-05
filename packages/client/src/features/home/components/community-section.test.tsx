import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ServerStatus } from "@createrington/shared/socket";
import { CommunitySection } from "@/features/home/components/community-section";
import type { RouterOutput } from "@/lib/trpc";
import { fails } from "@/test/backend";
import { renderWith } from "@/test/render";

type PlayerCount = RouterOutput["public"]["players"]["count"];
type TotalHours = RouterOutput["public"]["metrics"]["playtime"]["totalHours"];

const MAIN: ServerStatus = {
  serverId: 1,
  serverName: "Rails 'n Sails",
  serverSlug: "main",
  online: true,
  maintenance: false,
  scheduledMaintenance: null,
  playerCount: 7,
  maxPlayers: 20,
  lastUpdate: "2026-11-28T12:00:00.000Z",
};

const COUNT: PlayerCount = { count: 412 };
const HOURS: TotalHours = { serverId: null, totalHours: 98_765 };

function metric(title: string) {
  const card = screen.getByText(title).closest("[data-slot='card']");
  return within(card as HTMLElement);
}

describe("CommunitySection", () => {
  it("shows the live player count and the community totals", async () => {
    renderWith(<CommunitySection />, {
      servers: [MAIN],
      answers: {
        "public.players.count": COUNT,
        "public.metrics.playtime.totalHours": HOURS,
      },
    });

    expect(await metric("Total Players").findByText("412")).toBeTruthy();
    expect(await metric("Hours Played").findByText("98765")).toBeTruthy();
    expect(metric("Players Online").getByText("7")).toBeTruthy();
  });

  it("asks for every registered player and every season", async () => {
    const { backend } = renderWith(<CommunitySection />, {
      answers: {
        "public.players.count": COUNT,
        "public.metrics.playtime.totalHours": HOURS,
      },
    });

    await metric("Total Players").findByText("412");
    expect(backend.inputsOf("public.players.count")).toEqual([{}]);
    expect(backend.inputsOf("public.metrics.playtime.totalHours")).toEqual([
      {},
    ]);
  });

  it("waits for the server list before counting players online", async () => {
    renderWith(<CommunitySection />, {
      serversLoading: true,
      answers: {
        "public.players.count": COUNT,
        "public.metrics.playtime.totalHours": HOURS,
      },
    });

    expect(metric("Players Online").getByText("...")).toBeTruthy();
    await metric("Total Players").findByText("412");
  });

  it("marks the players online as unavailable when the main server is unknown", async () => {
    renderWith(<CommunitySection />, {
      answers: {
        "public.players.count": COUNT,
        "public.metrics.playtime.totalHours": HOURS,
      },
    });

    expect(metric("Players Online").getByText("–")).toBeTruthy();
    expect(
      metric("Players Online").getByText("Couldn't load right now"),
    ).toBeTruthy();
    await metric("Total Players").findByText("412");
  });

  it("marks a total that could not be loaded", async () => {
    renderWith(<CommunitySection />, {
      servers: [MAIN],
      answers: {
        "public.players.count": fails("SERVICE_UNAVAILABLE"),
        "public.metrics.playtime.totalHours": HOURS,
      },
    });

    expect(
      await metric("Total Players").findByText("Couldn't load right now"),
    ).toBeTruthy();
    expect(metric("Total Players").getByText("–")).toBeTruthy();
    expect(
      metric("Hours Played").getByText("Total playtime across all seasons"),
    ).toBeTruthy();
  });
});
