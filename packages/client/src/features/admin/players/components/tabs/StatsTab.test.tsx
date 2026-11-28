import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { StatsTab } from "@/features/admin/players/components/tabs/StatsTab";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Stats = RouterOutput["admin"]["players"]["minecraftStats"]["list"];
type Entry = Stats["stats"][number];

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

const SURVIVAL: Entry = {
  minecraftUuid: UUID,
  serverId: 1,
  stats: {
    "minecraft:mined": {
      "minecraft:stone": 300,
      "minecraft:diamond_ore": 12,
    },
    "minecraft:custom": { "minecraft:jump": 50 },
  },
  dataVersion: 3955,
  updatedAt: "2026-11-27T10:00:00.000Z",
};

const CREATIVE: Entry = {
  ...SURVIVAL,
  serverId: 2,
  stats: { "minecraft:mined": { "minecraft:stone": 100 } },
};

const NAMES: Record<number, string> = { 1: "Survival", 2: "Creative" };

function renderTab(answer: unknown) {
  return renderWith(
    <StatsTab playerId={UUID} getServerName={(id) => NAMES[id] ?? null} />,
    {
      answers: { "admin.players.minecraftStats.list": answer },
      user: ADMIN,
    },
  );
}

function category(name: string) {
  return screen.getByRole("button", { name: new RegExp(`^${name}`) });
}

describe("StatsTab", () => {
  it("adds up every server's stats by category", async () => {
    renderTab({ stats: [SURVIVAL, CREATIVE] });

    expect(await screen.findByText("3 stats")).toBeTruthy();
    expect(category("Mined").textContent).toBe("Mined2412 total");
    expect(category("General").textContent).toBe("General1");
  });

  it("opens a category to list its stats, biggest first", async () => {
    const { user } = renderTab({ stats: [SURVIVAL, CREATIVE] });

    await user.click(await screen.findByRole("button", { name: /^Mined/ }));

    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((row) => row.textContent)).toEqual([
      "Stone400",
      "Diamond Ore12",
    ]);
  });

  it("shows one server's stats when it is picked", async () => {
    const { user } = renderTab({ stats: [SURVIVAL, CREATIVE] });

    await screen.findByText("3 stats");
    await user.click(screen.getAllByRole("combobox")[0]);
    await user.click(await screen.findByRole("option", { name: "Creative" }));

    expect(screen.getByText("1 stats")).toBeTruthy();
    expect(category("Mined").textContent).toContain("100 total");
  });

  it("narrows the stats by the search", async () => {
    const { user } = renderTab({ stats: [SURVIVAL] });

    await screen.findByText("3 stats");
    await user.type(screen.getByPlaceholderText("Search stats..."), "diamond");

    await waitFor(() =>
      expect(screen.getByText("1 stats (filtered from 3)")).toBeTruthy(),
    );
    await user.click(screen.getByRole("button", { name: "Expand All" }));
    expect(screen.getByText("Diamond Ore")).toBeTruthy();
    expect(screen.queryByText("Stone")).toBeNull();
  });

  it("says so when the search matches nothing", async () => {
    const { user } = renderTab({ stats: [SURVIVAL] });

    await screen.findByText("3 stats");
    await user.type(screen.getByPlaceholderText("Search stats..."), "zzz");

    expect(await screen.findByText("No stats match your search")).toBeTruthy();
  });

  it("hides the server picker for a single server", async () => {
    renderTab({ stats: [SURVIVAL] });

    await screen.findByText("3 stats");
    expect(screen.getAllByRole("combobox")).toHaveLength(1);
  });

  it("says so when nothing was recorded", async () => {
    renderTab({ stats: [] });

    expect(
      await screen.findByText("No stats recorded for this player"),
    ).toBeTruthy();
  });

  it("shows the error when the stats fail to load", async () => {
    renderTab(fails("NOT_FOUND", "Player not found"));

    expect(await screen.findByText("Player not found")).toBeTruthy();
  });
});
