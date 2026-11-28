import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { RotationConfig } from "@/features/admin/structure-packs/components/RotationConfig";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Config =
  RouterOutput["admin"]["structurePacks"]["rotation"]["config"]["get"];

const CONFIG: Config = {
  id: 1,
  enabled: true,
  period: "weekly",
  dayOfWeek: 1,
  dayOfMonth: 1,
  time: "18:00",
  timezone: "Europe/Prague",
  boostUnitPrice: 100,
  timeWeightMultiplier: 1.5,
  boostWeightPerUnit: 0.5,
  gracePeriodMinutes: 60,
  createdAt: "2026-10-01T10:00:00.000Z",
  updatedAt: "2026-10-01T10:00:00.000Z",
};

function renderConfig(answers: Record<string, unknown> = {}) {
  return renderWith(<RotationConfig />, {
    user: ADMIN,
    answers: {
      "admin.structurePacks.rotation.config.get": CONFIG,
      ...answers,
    },
  });
}

async function saveButton() {
  return screen.findByRole("button", { name: "Save Config" });
}

describe("RotationConfig", () => {
  it("fills the form from the saved schedule and waits for a change", async () => {
    renderConfig();

    expect(await saveButton()).toHaveProperty("disabled", true);
    expect(screen.getByLabelText("Grace Period (minutes)")).toHaveProperty(
      "value",
      "60",
    );
    expect(screen.getByRole("combobox", { name: "Period" }).textContent).toBe(
      "Weekly",
    );
    expect(
      screen.getByRole("combobox", { name: "Day of Week" }).textContent,
    ).toBe("Monday");
    expect(screen.getByRole("combobox", { name: "Timezone" }).textContent).toBe(
      "Europe/Prague",
    );
  });

  it("saves only the fields that changed", async () => {
    const { user, backend } = renderConfig({
      "admin.structurePacks.rotation.config.update": {
        ...CONFIG,
        enabled: false,
        gracePeriodMinutes: 30,
      },
    });
    await saveButton();

    await user.click(screen.getByRole("switch", { name: /Rotations enabled/ }));
    const grace = screen.getByLabelText("Grace Period (minutes)");
    await user.clear(grace);
    await user.type(grace, "30");
    await user.click(screen.getByRole("button", { name: "Save Config" }));

    expect(await screen.findByText("Rotation config updated")).toBeTruthy();
    expect(
      backend.inputsOf("admin.structurePacks.rotation.config.update"),
    ).toEqual([{ enabled: false, gracePeriodMinutes: 30 }]);
  });

  it("treats a value typed back to the saved one as no change", async () => {
    const { user } = renderConfig();
    await saveButton();

    const price = screen.getByLabelText("Boost Unit Price");
    await user.clear(price);
    await user.type(price, "100");

    expect(screen.getByRole("button", { name: "Save Config" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("explains a number it cannot accept and blocks saving", async () => {
    const { user } = renderConfig();
    await saveButton();

    const price = screen.getByLabelText("Boost Unit Price");
    await user.clear(price);
    await user.type(price, "0");
    const weight = screen.getByLabelText("Time Weight Multiplier");
    await user.clear(weight);
    await user.type(weight, "0");

    expect(screen.getByText("Enter a whole number, 1 or more")).toBeTruthy();
    expect(screen.getByText("Enter a number greater than 0")).toBeTruthy();
    expect(price.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("button", { name: "Save Config" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("asks for the day of the month on a monthly schedule", async () => {
    const { user, backend } = renderConfig({
      "admin.structurePacks.rotation.config.update": CONFIG,
    });
    await saveButton();

    await user.click(screen.getByRole("combobox", { name: "Period" }));
    await user.click(await screen.findByRole("option", { name: "Monthly" }));
    await user.click(screen.getByRole("combobox", { name: "Day of Month" }));
    await user.click(await screen.findByRole("option", { name: "15" }));
    await user.click(screen.getByRole("button", { name: "Save Config" }));

    await waitFor(() =>
      expect(
        backend.inputsOf("admin.structurePacks.rotation.config.update"),
      ).toEqual([{ period: "monthly", dayOfMonth: 15 }]),
    );
  });

  it("picks a timezone from the searchable list", async () => {
    const { user, backend } = renderConfig({
      "admin.structurePacks.rotation.config.update": CONFIG,
    });
    await saveButton();

    await user.click(screen.getByRole("combobox", { name: "Timezone" }));
    await user.type(
      await screen.findByPlaceholderText("Europe/Prague, America/New_York…"),
      "Tokyo",
    );
    await user.click(await screen.findByRole("option", { name: "Asia/Tokyo" }));
    await user.click(screen.getByRole("button", { name: "Save Config" }));

    await waitFor(() =>
      expect(
        backend.inputsOf("admin.structurePacks.rotation.config.update"),
      ).toEqual([{ timezone: "Asia/Tokyo" }]),
    );
  });

  it("forces a rotation once confirmed", async () => {
    const { user, backend } = renderConfig({
      "admin.structurePacks.rotation.force": undefined,
    });
    await saveButton();

    await user.click(screen.getByRole("button", { name: "Force Rotation" }));
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: "Rotate Now" }),
    );

    expect(await screen.findByText("Rotation triggered")).toBeTruthy();
    expect(backend.routes()).toContain("admin.structurePacks.rotation.force");
  });

  it("clears the rotation once confirmed", async () => {
    const { user, backend } = renderConfig({
      "admin.structurePacks.rotation.clear": undefined,
    });
    await saveButton();

    await user.click(screen.getByRole("button", { name: "Clear Rotation" }));
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: "Clear Rotation" }),
    );

    expect(
      await screen.findByText(/^Rotation cleared\W+no active structure pack$/),
    ).toBeTruthy();
    expect(backend.routes()).toContain("admin.structurePacks.rotation.clear");
  });

  it("offers a retry when the schedule cannot be loaded", async () => {
    renderConfig({
      "admin.structurePacks.rotation.config.get": fails(
        "BAD_REQUEST",
        "Config is unavailable",
      ),
    });

    expect(await screen.findByText("Config is unavailable")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
  });
});
