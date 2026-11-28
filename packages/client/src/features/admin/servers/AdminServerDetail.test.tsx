import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { AdminServerDetail } from "@/features/admin/servers/AdminServerDetail";
import { deferred, fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Servers = RouterOutput["admin"]["servers"];

const DETAIL: Servers["get"] = {
  server: {
    serverId: 1,
    serverName: "Survival",
    serverSlug: "survival",
    maxPlayers: 50,
    status: "online",
    maintenance: false,
    playerCount: 6,
    ip: "10.0.0.1",
    port: 25565,
    players: [],
    lastChecked: "2026-11-28T10:00:00.000Z",
  },
  stats: { uniquePlayers: 120, totalHours: 4500, avgSessionSeconds: 2700 },
  leaderboard: [],
};

const STATUS: Servers["maintenance"]["status"] = {
  enabled: false,
  modEnabled: false,
  observedAt: null,
  pendingApply: false,
  schedule: null,
};

function renderDetail(detail: unknown, path = "/admin/servers/1") {
  return renderWith(<AdminServerDetail />, {
    answers: {
      "admin.servers.get": detail,
      "admin.servers.maintenance.status": STATUS,
      "admin.overlay.get": null,
    },
    user: ADMIN,
    path,
    route: "/admin/servers/:id",
  });
}

describe("AdminServerDetail", () => {
  it("shows a loading state while the server loads", async () => {
    const pending = deferred();
    renderDetail(pending.promise);

    expect(
      await screen.findByRole("status", { name: "Loading server data..." }),
    ).toBeTruthy();
    pending.resolve(DETAIL);
    await screen.findByRole("heading", { name: "Survival" });
  });

  it("shows the server header, stats and maintenance state", async () => {
    const { backend } = renderDetail(DETAIL);

    expect(
      await screen.findByRole("heading", { name: "Survival" }),
    ).toBeTruthy();
    expect(screen.getByText("10.0.0.1:25565")).toBeTruthy();
    expect(screen.getByText("4,500h")).toBeTruthy();
    expect(screen.getByText("45m")).toBeTruthy();
    expect(screen.getByText("/ 50")).toBeTruthy();
    expect(await screen.findByText("Inactive")).toBeTruthy();
    expect(backend.inputsOf("admin.servers.get")).toEqual([{ id: 1 }]);
  });

  it("switches to the management tab", async () => {
    const { user } = renderDetail(DETAIL);

    await screen.findByRole("heading", { name: "Survival" });
    await user.click(screen.getByRole("tab", { name: "Management" }));

    expect(screen.getByText("Whitelist Resync")).toBeTruthy();
  });

  it("says the server was not found", async () => {
    renderDetail(fails("NOT_FOUND", "Unknown server"));

    expect(await screen.findByText("Server not found")).toBeTruthy();
  });

  it("does not ask for a server id that is not a number", async () => {
    const { backend } = renderDetail(DETAIL, "/admin/servers/abc");

    expect(await screen.findByText("Server not found")).toBeTruthy();
    expect(backend.inputsOf("admin.servers.get")).toEqual([]);
  });

  it("offers a retry for any other failure", async () => {
    const { user, backend } = renderDetail(
      fails("INTERNAL_SERVER_ERROR", "Playtime manager offline"),
    );

    expect(await screen.findByText("Playtime manager offline")).toBeTruthy();
    backend.answer("admin.servers.get", DETAIL);
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(
      await screen.findByRole("heading", { name: "Survival" }),
    ).toBeTruthy();
  });
});
