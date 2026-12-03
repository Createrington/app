import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type {
  ScheduledMaintenance,
  ServerStatus as ServerStatusPayload,
} from "@createrington/shared/socket";
import { ServerStatus } from "@/components/server-status";
import { SidebarProvider } from "@/components/ui/sidebar";
import { renderWith } from "@/test/render";

const HOUR_MS = 60 * 60 * 1000;

function serverOf(
  overrides: Partial<ServerStatusPayload> = {},
): ServerStatusPayload {
  return {
    serverId: 1,
    serverName: "Main",
    serverSlug: "main",
    online: true,
    maintenance: false,
    scheduledMaintenance: null,
    playerCount: 3,
    maxPlayers: 20,
    lastUpdate: "2026-11-28T12:00:00.000Z",
    ...overrides,
  };
}

function scheduledIn(ms: number): ScheduledMaintenance {
  return {
    id: 7,
    scheduledAt: new Date(Date.now() + ms).toISOString(),
    estimatedMinutes: 30,
    status: "scheduled",
  };
}

function renderStatus(servers: ServerStatusPayload[], collapsed = false) {
  return renderWith(
    <SidebarProvider defaultOpen={!collapsed}>
      <ServerStatus />
    </SidebarProvider>,
    { servers },
  );
}

describe("ServerStatus", () => {
  it("shows a single server as online with its player count", () => {
    renderStatus([serverOf()]);

    expect(screen.getByText("Online")).toBeTruthy();
    expect(screen.getByText(/3 \/ 20/)).toBeTruthy();
  });

  it("says the status is unavailable when live data could not load", () => {
    renderWith(
      <SidebarProvider>
        <ServerStatus />
      </SidebarProvider>,
      { serversError: new Error("Live data unavailable") },
    );

    expect(screen.getByText("Status unavailable")).toBeTruthy();
    expect(screen.queryByText("Servers")).toBeNull();
  });

  it("shows a single server as offline", () => {
    renderStatus([serverOf({ online: false })]);

    expect(screen.getByText("Offline")).toBeTruthy();
  });

  it("shows maintenance ahead of the server being up", () => {
    renderStatus([serverOf({ maintenance: true })]);

    expect(screen.getByText("Maintenance")).toBeTruthy();
  });

  it("counts down to maintenance that starts within six hours", () => {
    renderStatus([
      serverOf({ scheduledMaintenance: scheduledIn(2 * HOUR_MS + 30_000) }),
    ]);

    expect(screen.getByText("Maintenance in 2h 0m")).toBeTruthy();
  });

  it("stays online while maintenance is further off than six hours", () => {
    renderStatus([
      serverOf({ scheduledMaintenance: scheduledIn(12 * HOUR_MS) }),
    ]);

    expect(screen.getByText("Online")).toBeTruthy();
  });

  it("does not count down to maintenance that is already running", () => {
    renderStatus([
      serverOf({
        scheduledMaintenance: {
          ...scheduledIn(HOUR_MS),
          status: "active",
        },
      }),
    ]);

    expect(screen.getByText("Online")).toBeTruthy();
  });

  it("adds up every server when there is more than one", () => {
    renderStatus([
      serverOf(),
      serverOf({ serverId: 2, playerCount: 5, maxPlayers: 10 }),
      serverOf({ serverId: 3, online: false, playerCount: 0, maxPlayers: 50 }),
    ]);

    expect(screen.getByText("Servers")).toBeTruthy();
    expect(screen.getByText("2 / 3")).toBeTruthy();
    expect(screen.getByText("8 / 30")).toBeTruthy();
  });

  it("keeps the player count when the sidebar is collapsed", () => {
    renderStatus([serverOf()], true);

    expect(screen.getByText("3 / 20")).toBeTruthy();
  });
});
