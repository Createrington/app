import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { MaintenanceToggle } from "@/features/admin/servers/components/MaintenanceToggle";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Maintenance = RouterOutput["admin"]["servers"]["maintenance"];
type Status = Maintenance["status"];

const OFF: Status = {
  enabled: false,
  modEnabled: false,
  observedAt: "2026-11-28T10:00:00.000Z",
  pendingApply: false,
  schedule: null,
};

const ON: Status = { ...OFF, enabled: true, modEnabled: true };

function renderToggle(
  status: Status,
  answers: Record<string, unknown> = {},
  isMaintenance = false,
) {
  return renderWith(
    <MaintenanceToggle serverId={1} isMaintenance={isMaintenance} />,
    {
      answers: { "admin.servers.maintenance.status": status, ...answers },
      user: ADMIN,
    },
  );
}

describe("MaintenanceToggle", () => {
  it("turns maintenance on right away until the next restart", async () => {
    const { user, backend } = renderToggle(OFF, {
      "admin.servers.maintenance.toggle": { enabled: true, applied: true },
    });

    expect(await screen.findByText("Inactive")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Enable" }));
    await user.click(screen.getByRole("tab", { name: "Instant" }));
    await user.click(
      screen.getByRole("checkbox", {
        name: "Turn off automatically at the next server restart",
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Enable Maintenance Now" }),
    );

    expect(await screen.findByText("Maintenance mode enabled")).toBeTruthy();
    expect(backend.inputsOf("admin.servers.maintenance.toggle")).toEqual([
      { serverId: 1, enabled: true, untilRestart: true },
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("warns when maintenance is armed but the server is unreachable", async () => {
    const { user } = renderToggle(OFF, {
      "admin.servers.maintenance.toggle": { enabled: true, applied: false },
    });

    await screen.findByText("Inactive");
    await user.click(screen.getByRole("button", { name: "Enable" }));
    await user.click(screen.getByRole("tab", { name: "Instant" }));
    await user.click(
      screen.getByRole("button", { name: "Enable Maintenance Now" }),
    );

    expect(
      await screen.findByText(
        /Maintenance mode armed\. The server is unreachable/,
      ),
    ).toBeTruthy();
  });

  it("schedules maintenance with the chosen type and duration", async () => {
    const { user, backend } = renderToggle(OFF, {
      "admin.servers.maintenance.schedule": {
        id: 3,
        scheduledAt: "2026-11-29T18:00:00.000Z",
      },
    });

    await screen.findByText("Inactive");
    await user.click(screen.getByRole("button", { name: "Enable" }));
    const schedule = screen.getByRole<HTMLButtonElement>("button", {
      name: "Schedule Maintenance",
    });
    expect(schedule.disabled).toBe(true);

    await user.click(screen.getByRole("combobox", { name: "Type" }));
    await user.click(
      await screen.findByRole("option", { name: "Modpack & Server Update" }),
    );
    fireEvent.change(screen.getByLabelText("Start Date & Time"), {
      target: { value: "2026-11-29T18:00" },
    });
    const minutes = screen.getByLabelText("Estimated Duration (minutes)");
    await user.clear(minutes);
    await user.type(minutes, "45");
    await user.click(schedule);

    expect(await screen.findByText("Maintenance scheduled")).toBeTruthy();
    expect(backend.inputsOf("admin.servers.maintenance.schedule")).toEqual([
      {
        serverId: 1,
        type: "modpack_update",
        scheduledAt: new Date("2026-11-29T18:00").toISOString(),
        estimatedMinutes: 45,
      },
    ]);
  });

  it("falls back to thirty minutes for a duration that is not a positive number", async () => {
    const { user } = renderToggle(OFF);

    await screen.findByText("Inactive");
    await user.click(screen.getByRole("button", { name: "Enable" }));
    const minutes = screen.getByLabelText<HTMLInputElement>(
      "Estimated Duration (minutes)",
    );
    await user.clear(minutes);
    await user.type(minutes, "0");
    await user.tab();

    expect(minutes.value).toBe("30");
  });

  it("turns maintenance off and announces the end when asked", async () => {
    const { user, backend } = renderToggle(ON, {
      "admin.servers.maintenance.toggle": { enabled: false, applied: true },
    });

    expect(await screen.findByText("Active")).toBeTruthy();
    expect(screen.getByText("Only allowed players can join")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Disable" }));
    await user.click(
      screen.getByRole("checkbox", {
        name: 'Send "maintenance ended" announcement to Discord',
      }),
    );
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Disable",
      }),
    );

    expect(await screen.findByText("Maintenance mode disabled")).toBeTruthy();
    expect(backend.inputsOf("admin.servers.maintenance.toggle")).toEqual([
      { serverId: 1, enabled: false, announce: true },
    ]);
  });

  it("keeps the disable dialog open and shows the error when it fails", async () => {
    const { user } = renderToggle(ON, {
      "admin.servers.maintenance.toggle": fails(
        "SERVICE_UNAVAILABLE",
        "RCON is down",
      ),
    });

    await screen.findByText("Active");
    await user.click(screen.getByRole("button", { name: "Disable" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Disable",
      }),
    );

    expect(await screen.findByText("RCON is down")).toBeTruthy();
    expect(screen.getByRole("alertdialog")).toBeTruthy();
  });

  it("shows maintenance as active from the live server state alone", async () => {
    renderToggle(OFF, {}, true);

    expect(await screen.findByText("Active")).toBeTruthy();
  });

  it("says maintenance waits for the server to come back", async () => {
    renderToggle({ ...ON, pendingApply: true });

    expect(await screen.findByText("Pending")).toBeTruthy();
    expect(
      screen.getByText("Waiting for the server to come back online to apply"),
    ).toBeTruthy();
  });

  it("notes maintenance that ends at the next restart", async () => {
    renderToggle({
      ...ON,
      schedule: {
        id: 2,
        scheduledAt: "2026-11-28T09:00:00.000Z",
        estimatedMinutes: null,
        status: "active",
        untilRestart: true,
      },
    });

    expect(
      await screen.findByText(
        "Only allowed players can join · turns off at the next restart",
      ),
    ).toBeTruthy();
  });

  it("cancels a scheduled maintenance", async () => {
    const { user, backend } = renderToggle(
      {
        ...OFF,
        schedule: {
          id: 3,
          scheduledAt: "2099-11-29T18:00:00.000Z",
          estimatedMinutes: 45,
          status: "scheduled",
          untilRestart: false,
        },
      },
      { "admin.servers.maintenance.cancelSchedule": undefined },
    );

    expect(await screen.findByText(/~45 min/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Cancel Schedule" }));

    expect(
      await screen.findByText("Scheduled maintenance cancelled"),
    ).toBeTruthy();
    expect(
      backend.inputsOf("admin.servers.maintenance.cancelSchedule"),
    ).toEqual([{ serverId: 1 }]);
  });
});
