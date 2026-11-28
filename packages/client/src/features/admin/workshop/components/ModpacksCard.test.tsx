import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { ModpacksCard } from "@/features/admin/workshop/components/ModpacksCard";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Modpack = RouterOutput["admin"]["modpacks"]["list"][number];

const STAMP = "2026-11-01T10:00:00.000Z";

const SEASON: Modpack = {
  id: 3,
  name: "Season 3",
  description: "The main pack",
  curseforgeProjectId: 925200,
  shipsServerPack: false,
  serverId: null,
  titleImageUrl: null,
  iconUrl: null,
  createdBy: ADMIN.discordId,
  createdAt: STAMP,
  updatedAt: STAMP,
  modCount: 120,
  liveCount: 118,
  workshops: [
    { id: 9, name: "Create Season", slug: "create-season", status: "open" },
  ],
  launcherPackSlug: null,
};

const LAUNCHER: Modpack = {
  ...SEASON,
  id: 4,
  name: "Launcher Pack",
  description: null,
  curseforgeProjectId: null,
  workshops: [],
  launcherPackSlug: "createrington",
};

const SPARE: Modpack = {
  ...SEASON,
  id: 5,
  name: "Spare",
  description: null,
  curseforgeProjectId: null,
  workshops: [],
};

function rowOf(name: string) {
  const row = screen.getByText(name).closest("tr");
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

describe("ModpacksCard", () => {
  it("lists each modpack with where it is published and who feeds it", async () => {
    renderWith(<ModpacksCard />, {
      user: ADMIN,
      answers: { "admin.modpacks.list": [SEASON, SPARE] },
    });

    expect(await screen.findByText("Modpacks (2)")).toBeTruthy();
    const season = rowOf("Season 3");
    expect(within(season).getByText("Published")).toBeTruthy();
    expect(within(season).getByText("#925200")).toBeTruthy();
    expect(within(season).getByText("Create Season")).toBeTruthy();
    expect(within(season).getByText("118 live")).toBeTruthy();
    const spare = rowOf("Spare");
    expect(within(spare).getByText("Unpublished")).toBeTruthy();
    expect(within(spare).getByText("None")).toBeTruthy();
  });

  it("says why a modpack in use cannot be deleted", async () => {
    renderWith(<ModpacksCard />, {
      user: ADMIN,
      answers: { "admin.modpacks.list": [SEASON, LAUNCHER] },
    });

    await screen.findByText("Season 3");
    expect(
      within(rowOf("Season 3")).getByRole("button", {
        name: "In use by a workshop",
      }),
    ).toHaveProperty("disabled", true);
    expect(
      within(rowOf("Launcher Pack")).getByRole("button", {
        name: 'Offered by the launcher as "createrington"',
      }),
    ).toHaveProperty("disabled", true);
  });

  it("deletes an unused modpack after confirming", async () => {
    const { user, backend } = renderWith(<ModpacksCard />, {
      user: ADMIN,
      answers: {
        "admin.modpacks.list": [SPARE],
        "admin.modpacks.delete": undefined,
      },
    });

    await user.click(
      within(await screen.findByRole("row", { name: /Spare/ })).getByRole(
        "button",
        { name: "Delete" },
      ),
    );
    const confirm = await screen.findByRole("alertdialog", {
      name: 'Delete "Spare"?',
    });
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Modpack deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.delete")).toEqual([
      { modpackId: 5 },
    ]);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("opens the settings of a modpack", async () => {
    const { user } = renderWith(<ModpacksCard />, {
      user: ADMIN,
      answers: { "admin.modpacks.list": [SPARE] },
    });

    await user.click(
      within(await screen.findByRole("row", { name: /Spare/ })).getByRole(
        "button",
        { name: "Edit" },
      ),
    );

    expect(
      await screen.findByRole("dialog", { name: "Modpack Settings" }),
    ).toBeTruthy();
  });

  it("offers to create the first modpack", async () => {
    const { user } = renderWith(<ModpacksCard />, {
      user: ADMIN,
      answers: { "admin.modpacks.list": [] },
    });

    expect(await screen.findByText("No modpacks yet")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "New Modpack" }));
    expect(
      await screen.findByRole("dialog", { name: "New Modpack" }),
    ).toBeTruthy();
  });

  it("shows why the modpacks could not be loaded", async () => {
    renderWith(<ModpacksCard />, {
      user: ADMIN,
      answers: {
        "admin.modpacks.list": fails("BAD_REQUEST", "Modpacks unavailable"),
      },
    });

    expect(await screen.findByText("Modpacks unavailable")).toBeTruthy();
  });
});
