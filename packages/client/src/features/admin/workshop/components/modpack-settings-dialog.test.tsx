import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { ModpackSettingsDialog } from "@/features/admin/workshop/components/modpack-settings-dialog";
import { ADMIN, renderWith } from "@/test/render";

type Modpack = RouterOutput["admin"]["modpacks"]["list"][number];

const MODPACK: Modpack = {
  id: 3,
  name: "Season 3",
  description: "The main pack",
  curseforgeProjectId: 925200,
  shipsServerPack: true,
  serverId: null,
  titleImageUrl: null,
  iconUrl: "https://assets.example/icon.png",
  createdBy: ADMIN.discordId,
  createdAt: "2026-11-01T10:00:00.000Z",
  updatedAt: "2026-11-01T10:00:00.000Z",
  modCount: 120,
  liveCount: 118,
  workshops: [],
  launcherPackSlug: null,
};

function renderDialog(onOpenChange = vi.fn()) {
  const rendered = renderWith(
    <ModpackSettingsDialog modpack={MODPACK} onOpenChange={onOpenChange} />,
    {
      user: ADMIN,
      answers: { "admin.modpacks.update": { ...MODPACK, name: "Season 4" } },
    },
  );
  return { ...rendered, onOpenChange };
}

describe("ModpackSettingsDialog", () => {
  it("fills the form from the modpack", () => {
    renderDialog();

    expect(screen.getByLabelText("Name")).toHaveProperty("value", "Season 3");
    expect(
      screen.getByLabelText("Published Modpack Project ID (Optional)"),
    ).toHaveProperty("value", "925200");
    expect(
      screen.getByRole("switch", { name: /Ships a server pack/ }),
    ).toHaveProperty("ariaChecked", "true");
  });

  it("saves the changed fields, clearing emptied ones to null", async () => {
    const { user, backend, onOpenChange } = renderDialog();

    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Season 4");
    await user.clear(screen.getByLabelText("Description"));
    await user.clear(
      screen.getByLabelText("Published Modpack Project ID (Optional)"),
    );
    await user.type(
      screen.getByLabelText("Title Image URL (Optional)"),
      " https://assets.example/title.png ",
    );
    await user.click(
      screen.getByRole("switch", { name: /Ships a server pack/ }),
    );
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Modpack settings saved")).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.update")).toEqual([
      {
        modpackId: 3,
        patch: {
          name: "Season 4",
          description: null,
          curseforgeProjectId: null,
          shipsServerPack: false,
          titleImageUrl: "https://assets.example/title.png",
        },
      },
    ]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("leaves an untouched server-pack switch out of a rename", async () => {
    const { user, backend } = renderDialog();

    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Season 4");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Modpack settings saved")).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.update")).toEqual([
      { modpackId: 3, patch: { name: "Season 4" } },
    ]);
  });

  it("closes without a request when nothing changed", async () => {
    const { user, backend, onOpenChange } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(backend.routes()).toEqual([]);
  });

  it("refuses an icon link that is not http", async () => {
    const { user, backend } = renderDialog();

    const icon = screen.getByLabelText("Icon URL (Optional)");
    await user.clear(icon);
    await user.type(icon, "assets.example/icon.png");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("Icon URL must start with http:// or https://"),
    ).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });
});
