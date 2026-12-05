import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { ContentGatewayCard } from "@/features/admin/owner/components/content-gateway-card";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Snapshot = RouterOutput["owner"]["contentGateway"]["budget"]["get"];
type Upstream = Snapshot["curseforge"];
type DayPool = Upstream["days"][number]["pools"][number];

function pool(consumer: string, counts: Partial<DayPool>): DayPool {
  return {
    consumer,
    pool: "default",
    calls: 0,
    hits: 0,
    withheld: 0,
    forbidden: 0,
    throttled: 0,
    ...counts,
  };
}

const CURSEFORGE: Upstream = {
  used: 12,
  limitPerMinute: 300,
  withheld: 2,
  resetsAt: "2026-11-28T12:01:00.000Z",
  heldUntil: null,
  pools: [
    {
      consumer: "app",
      pool: "default",
      used: 12,
      withheld: 2,
      limitPerMinute: null,
    },
  ],
  days: [
    {
      date: "2026-11-28",
      pools: [
        pool("app", { calls: 100, hits: 40, forbidden: 1 }),
        pool("launcher", { calls: 50 }),
      ],
    },
    {
      date: "2026-11-25",
      pools: [pool("app", { calls: 30, throttled: 2 })],
    },
    {
      date: "2026-11-15",
      pools: [pool("app", { calls: 1000 })],
    },
  ],
};

const MODRINTH: Upstream = {
  ...CURSEFORGE,
  used: 0,
  withheld: 0,
  pools: [],
  days: [],
};

const SNAPSHOT: Snapshot = {
  source: "redis",
  historyDays: 30,
  curseforge: CURSEFORGE,
  modrinth: MODRINTH,
};

function renderCard(answers: Record<string, unknown> = {}) {
  return renderWith(<ContentGatewayCard />, {
    answers: {
      "owner.contentGateway.budget.get": SNAPSHOT,
      "owner.curseforgeCdn.get": { enabled: false },
      ...answers,
    },
    user: ADMIN,
  });
}

function summary(label: string) {
  return screen.getAllByText(label, { selector: "dt" })[0].parentElement!;
}

describe("ContentGatewayCard", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-28T12:00:30.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts today's and this week's calls and flags refusals", async () => {
    renderCard();

    await screen.findByText("app / default 12 (2 withheld)");
    expect(within(summary("Today")).getByText("150")).toBeTruthy();
    expect(within(summary("Last 7 days")).getByText("180")).toBeTruthy();
    expect(within(summary("Refused")).getByText("1")).toBeTruthy();
    expect(within(summary("Throttled")).getByText("2")).toBeTruthy();
    expect(within(summary("This minute")).getByText("12 / 300")).toBeTruthy();
  });

  it("lists each day with its calls by pool", async () => {
    renderCard();

    const today = (
      await screen.findByText("app / default 100 · launcher / default 50")
    ).closest("tr")!;
    expect(within(today).getByText("150")).toBeTruthy();
    expect(within(today).getByText("40")).toBeTruthy();
  });

  it("shows the hold after a 429", async () => {
    renderCard({
      "owner.contentGateway.budget.get": {
        ...SNAPSHOT,
        curseforge: { ...CURSEFORGE, heldUntil: "2026-11-28T12:05:00.000Z" },
      },
    });

    expect(await screen.findByText(/^Until /)).toBeTruthy();
  });

  it("notes counts that only live in memory", async () => {
    renderCard({
      "owner.contentGateway.budget.get": { ...SNAPSHOT, source: "memory" },
    });

    expect(
      await screen.findByText(/keeps its counts in memory on this environment/),
    ).toBeTruthy();
  });

  it("says when the gateway cannot read its counts", async () => {
    renderCard({
      "owner.contentGateway.budget.get": { ...SNAPSHOT, source: "unavailable" },
    });

    expect(
      await screen.findByText(/cannot read its stored counts right now/),
    ).toBeTruthy();
  });

  it("shows the error when the budget fails to load", async () => {
    renderCard({
      "owner.contentGateway.budget.get": fails(
        "SERVICE_UNAVAILABLE",
        "Gateway offline",
      ),
    });

    expect(
      await screen.findByText(
        "Failed to load the gateway's budget: Gateway offline",
      ),
    ).toBeTruthy();
  });

  it("turns the CurseForge CDN fallback on", async () => {
    const { user, backend } = renderCard({
      "owner.curseforgeCdn.update": { enabled: true },
    });

    const toggle = await screen.findByRole("switch", {
      name: "CurseForge CDN fallback",
    });
    await vi.waitFor(() => expect(toggle.hasAttribute("disabled")).toBe(false));
    await user.click(toggle);

    expect(
      await screen.findByText("CurseForge CDN fallback enabled"),
    ).toBeTruthy();
    expect(backend.inputsOf("owner.curseforgeCdn.update")).toEqual([
      { enabled: true },
    ]);
  });

  it("switches to the Modrinth budget", async () => {
    const { user } = renderCard();

    await screen.findByText("app / default 12 (2 withheld)");
    await user.click(screen.getByRole("tab", { name: "Modrinth" }));

    expect(within(summary("Today")).getByText("0")).toBeTruthy();
  });
});
