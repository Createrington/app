import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { IntakeSettingsCard } from "@/features/admin/waitlists/components/intake-settings-card";
import { ADMIN, renderWith } from "@/test/render";

type Settings = RouterOutput["admin"]["settings"]["get"];

const OPEN: Settings = {
  intakeMode: "auto",
  playerLimit: 100,
  playerCount: 80,
  reservedSlots: 5,
};

function limitInput() {
  return screen.getByLabelText<HTMLInputElement>("Player Limit");
}

function saveButton() {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
}

describe("IntakeSettingsCard", () => {
  it("says intake is open while there is room", async () => {
    renderWith(<IntakeSettingsCard />, {
      answers: { "admin.settings.get": OPEN },
      user: ADMIN,
    });

    expect(await screen.findByText("Open")).toBeTruthy();
    expect(screen.getByText("80 / 100 players · 5 reserved")).toBeTruthy();
    expect(limitInput().value).toBe("100");
  });

  it("says players wait when the reserved slots fill the server", async () => {
    renderWith(<IntakeSettingsCard />, {
      answers: {
        "admin.settings.get": { ...OPEN, playerCount: 95 },
      },
      user: ADMIN,
    });

    expect(await screen.findByText("Waitlist")).toBeTruthy();
  });

  it("says players wait while intake is closed", async () => {
    renderWith(<IntakeSettingsCard />, {
      answers: {
        "admin.settings.get": {
          ...OPEN,
          intakeMode: "closed",
          reservedSlots: 0,
        },
      },
      user: ADMIN,
    });

    expect(await screen.findByText("Waitlist")).toBeTruthy();
    expect(screen.getByText("80 / 100 players")).toBeTruthy();
  });

  it("saves a changed player limit", async () => {
    const { user, backend } = renderWith(<IntakeSettingsCard />, {
      answers: {
        "admin.settings.get": OPEN,
        "admin.settings.update": undefined,
      },
      user: ADMIN,
    });

    await screen.findByText("Open");
    expect(saveButton().disabled).toBe(true);
    await user.clear(limitInput());
    await user.type(limitInput(), "120");
    await user.click(saveButton());

    expect(await screen.findByText("Player limit updated")).toBeTruthy();
    expect(backend.inputsOf("admin.settings.update")).toEqual([
      { playerLimit: 120 },
    ]);
  });

  it("refuses a limit outside 0 to 1000 without asking the server", async () => {
    const { user, backend } = renderWith(<IntakeSettingsCard />, {
      answers: { "admin.settings.get": OPEN },
      user: ADMIN,
    });

    await screen.findByText("Open");
    await user.clear(limitInput());
    await user.type(limitInput(), "1001");
    await user.click(saveButton());

    expect(
      await screen.findByText(
        "Player limit must be a whole number between 0 and 1000",
      ),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.settings.update")).toEqual([]);
  });

  it("closes intake from the mode picker", async () => {
    const { user, backend } = renderWith(<IntakeSettingsCard />, {
      answers: {
        "admin.settings.get": OPEN,
        "admin.settings.update": undefined,
      },
      user: ADMIN,
    });

    await screen.findByText("Open");
    await user.click(screen.getByRole("combobox"));
    await user.click(
      await screen.findByRole("option", { name: "Closed (force waitlist)" }),
    );

    expect(await screen.findByText("Intake closed")).toBeTruthy();
    await waitFor(() =>
      expect(backend.inputsOf("admin.settings.update")).toEqual([
        { intakeMode: "closed" },
      ]),
    );
  });
});
