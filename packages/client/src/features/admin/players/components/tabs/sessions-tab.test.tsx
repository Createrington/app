import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { SessionsTab } from "@/features/admin/players/components/tabs/sessions-tab";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Sessions = RouterOutput["admin"]["players"]["sessions"]["list"];
type Session = Sessions["items"][number];

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

const FINISHED: Session = {
  id: 41,
  playerMinecraftUuid: UUID,
  serverId: 1,
  sessionStart: "2026-11-27T10:00:00.000Z",
  sessionEnd: "2026-11-27T12:30:00.000Z",
  secondsPlayed: "9000",
  lastSeenAt: "2026-11-27T12:30:00.000Z",
  startPlayTicks: null,
  lastPlayTicks: null,
  activeSeconds: "9000",
};

const LIVE: Session = {
  ...FINISHED,
  id: 42,
  serverId: 2,
  sessionStart: "2026-11-28T10:00:00.000Z",
  sessionEnd: null,
  secondsPlayed: null,
};

function page(items: Session[]): Sessions {
  return {
    items,
    pagination: { page: 0, limit: 10, total: items.length, totalPages: 1 },
  };
}

const SERVER_NAMES: Record<number, string> = { 1: "Survival", 2: "Creative" };

function renderTab(answer: unknown) {
  return renderWith(
    <SessionsTab
      playerId={UUID}
      getServerName={(id) => SERVER_NAMES[id] ?? null}
    />,
    { answers: { "admin.players.sessions.list": answer }, user: ADMIN },
  );
}

describe("SessionsTab", () => {
  it("lists sessions by server with their length", async () => {
    renderTab(page([LIVE, FINISHED]));

    const finished = (await screen.findByText("Session #41")).closest("tr")!;
    expect(within(finished).getByText("Survival")).toBeTruthy();
    expect(within(finished).queryByText("Active")).toBeNull();

    const live = screen.getByText("Session #42").closest("tr")!;
    expect(within(live).getByText("Creative")).toBeTruthy();
    expect(within(live).getByText("Active")).toBeTruthy();
    expect(within(live).getByText("In progress")).toBeTruthy();
    expect(screen.getByText("2 total")).toBeTruthy();
  });

  it("asks for the player's sessions ten at a time", async () => {
    const { backend } = renderTab(page([FINISHED]));

    await screen.findByText("Session #41");
    expect(backend.inputsOf("admin.players.sessions.list")).toEqual([
      { id: UUID, page: 0, limit: 10 },
    ]);
  });

  it("says so when the player has no sessions", async () => {
    renderTab(page([]));

    expect(await screen.findByText("No sessions found")).toBeTruthy();
  });

  it("loads the sessions again on refresh", async () => {
    const { user, backend } = renderTab(page([FINISHED]));

    await screen.findByText("Session #41");
    await user.click(screen.getByRole("button", { name: "Refresh" }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.players.sessions.list")).toHaveLength(2),
    );
  });

  it("shows the error when the sessions fail to load", async () => {
    renderTab(fails("INTERNAL_SERVER_ERROR", "Sessions unavailable"));

    expect(await screen.findByText(/Sessions unavailable/)).toBeTruthy();
  });
});
