import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { SettingsDialog } from "@/features/admin/gallery/components/settings-dialog";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

const SETTINGS: RouterOutput["admin"]["gallery"]["settings"]["get"] = {
  rewardAmount: 250,
  weeklyRewardCap: 3,
};

describe("SettingsDialog", () => {
  it("loads nothing while it is closed", () => {
    const { backend } = renderWith(
      <SettingsDialog open={false} onOpenChange={vi.fn()} />,
      { user: ADMIN },
    );

    expect(backend.routes()).toEqual([]);
  });

  it("only lets the admin save once something changed", async () => {
    renderWith(<SettingsDialog open onOpenChange={vi.fn()} />, {
      user: ADMIN,
      answers: { "admin.gallery.settings.get": SETTINGS },
    });

    expect(await screen.findByLabelText("Reward amount")).toHaveProperty(
      "value",
      "250",
    );
    expect(screen.getByLabelText("Weekly cap")).toHaveProperty("value", "3");
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("saves the new reward and cap and closes", async () => {
    const onOpenChange = vi.fn();
    const { user, backend } = renderWith(
      <SettingsDialog open onOpenChange={onOpenChange} />,
      {
        user: ADMIN,
        answers: {
          "admin.gallery.settings.get": SETTINGS,
          "admin.gallery.settings.update": {
            rewardAmount: 500,
            weeklyRewardCap: 5,
          },
        },
      },
    );

    const reward = await screen.findByLabelText("Reward amount");
    await user.clear(reward);
    await user.type(reward, "500");
    const cap = screen.getByLabelText("Weekly cap");
    await user.clear(cap);
    await user.type(cap, "5");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Gallery rewards saved")).toBeTruthy();
    expect(backend.inputsOf("admin.gallery.settings.update")).toEqual([
      { rewardAmount: 500, weeklyRewardCap: 5 },
    ]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("refuses a weekly cap above one hundred", async () => {
    const { user } = renderWith(
      <SettingsDialog open onOpenChange={vi.fn()} />,
      {
        user: ADMIN,
        answers: { "admin.gallery.settings.get": SETTINGS },
      },
    );

    const cap = await screen.findByLabelText("Weekly cap");
    await user.clear(cap);
    await user.type(cap, "101");

    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("shows why the settings could not be loaded", async () => {
    renderWith(<SettingsDialog open onOpenChange={vi.fn()} />, {
      user: ADMIN,
      answers: {
        "admin.gallery.settings.get": fails(
          "INTERNAL_SERVER_ERROR",
          "Settings are unavailable",
        ),
      },
    });

    expect(await screen.findByText("Settings are unavailable")).toBeTruthy();
    expect(screen.queryByLabelText("Reward amount")).toBeNull();
  });
});
