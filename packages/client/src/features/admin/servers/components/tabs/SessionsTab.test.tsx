import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { SessionsTab } from "@/features/admin/servers/components/tabs/SessionsTab";
import { ADMIN, renderWith } from "@/test/render";

type Sessions = RouterOutput["admin"]["servers"]["sessions"];
type Session = Sessions["items"][number];

const DONE: Session = {
  id: 1,
  playerMinecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  minecraftUsername: "Steve",
  serverId: 1,
  sessionStart: "2026-11-27T10:00:00.000Z",
  sessionEnd: "2026-11-27T11:30:00.000Z",
  secondsPlayed: 5400,
};

const LIVE: Session = {
  ...DONE,
  id: 2,
  playerMinecraftUuid: "ec561538-f3fd-461d-aff5-086b22154bce",
  minecraftUsername: "Alex",
  sessionEnd: null,
  secondsPlayed: null,
};

function page(items: Session[]): Sessions {
  return {
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
  };
}

describe("SessionsTab", () => {
  it("links each session to its player and marks live ones", async () => {
    const { backend } = renderWith(<SessionsTab serverId={1} />, {
      answers: { "admin.servers.sessions": page([LIVE, DONE]) },
      user: ADMIN,
    });

    const steve = await screen.findByRole("link", { name: /Steve/ });
    expect(steve.getAttribute("href")).toBe(
      "/admin/players/8667ba71-b85a-4004-af54-457a9734eed7",
    );
    const live = screen.getByRole("link", { name: /Alex/ }).closest("tr")!;
    expect(within(live).getAllByText("Active")).toHaveLength(2);
    expect(backend.inputsOf("admin.servers.sessions")).toEqual([
      { serverId: 1, page: 0, limit: 20 },
    ]);
  });

  it("says when the server has no sessions", async () => {
    renderWith(<SessionsTab serverId={1} />, {
      answers: { "admin.servers.sessions": page([]) },
      user: ADMIN,
    });

    expect(
      await screen.findByText("No sessions found for this server"),
    ).toBeTruthy();
  });
});
