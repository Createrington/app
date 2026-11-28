import { Route, Routes } from "react-router";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { CreateWorkshopDialog } from "@/features/admin/workshop/components/CreateWorkshopDialog";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Modpack = RouterOutput["admin"]["modpacks"]["list"][number];
type Workshop = RouterOutput["admin"]["workshops"]["create"];

const STAMP = "2026-11-01T10:00:00.000Z";

const MODPACK: Modpack = {
  id: 3,
  name: "Season 3",
  description: null,
  curseforgeProjectId: null,
  shipsServerPack: false,
  serverId: null,
  titleImageUrl: null,
  iconUrl: null,
  createdBy: ADMIN.discordId,
  createdAt: STAMP,
  updatedAt: STAMP,
  modCount: 0,
  liveCount: 0,
  workshops: [],
  launcherPackSlug: null,
};

const CREATED: Workshop = {
  id: 9,
  name: "Create Season",
  slug: "create-season",
  description: null,
  status: "draft",
  gameVersion: "1.21.1",
  modLoaderType: 6,
  classId: 6,
  baseModpackProjectId: null,
  modpackId: 3,
  maxModsPerUser: 5,
  maxUpvotesPerUser: 5,
  discordForumChannelId: null,
  createdBy: ADMIN.discordId,
  createdAt: STAMP,
  updatedAt: STAMP,
};

function Pages() {
  return (
    <Routes>
      <Route
        path="/admin/tools/workshop"
        element={<CreateWorkshopDialog open onOpenChange={vi.fn()} />}
      />
      <Route
        path="/admin/tools/workshop/:slug"
        element={<p>Workshop page</p>}
      />
    </Routes>
  );
}

function renderDialog(answers: Record<string, unknown> = {}) {
  return renderWith(<Pages />, {
    user: ADMIN,
    path: "/admin/tools/workshop",
    answers: {
      "admin.modpacks.list": [MODPACK],
      "admin.workshops.listGameVersions": ["1.21.1", "1.20.1"],
      ...answers,
    },
  });
}

async function pickVersion(
  user: ReturnType<typeof renderDialog>["user"],
  version: string,
) {
  await user.click(
    await screen.findByRole("combobox", { name: "Game Version" }),
  );
  await user.click(await screen.findByRole("option", { name: version }));
}

describe("CreateWorkshopDialog", () => {
  it("creates a draft with a new modpack and opens it", async () => {
    const { user, backend } = renderDialog({
      "admin.workshops.create": CREATED,
    });

    await user.type(screen.getByLabelText("Name"), "Create Season");
    await user.type(screen.getByLabelText("Modpack Name"), "Season 4");
    await pickVersion(user, "1.21.1");
    await user.click(screen.getByRole("button", { name: "Create Draft" }));

    expect(await screen.findByText("Workshop page")).toBeTruthy();
    expect(
      screen.getByText('Workshop "Create Season" created as draft'),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.create")).toEqual([
      {
        name: "Create Season",
        gameVersion: "1.21.1",
        modLoaderType: 6,
        newModpackName: "Season 4",
        maxModsPerUser: 5,
        maxUpvotesPerUser: 5,
      },
    ]);
  });

  it("feeds an existing modpack instead of naming a new one", async () => {
    const { user, backend } = renderDialog({
      "admin.workshops.create": CREATED,
    });

    await user.type(screen.getByLabelText("Name"), "Create Season");
    await user.click(screen.getByRole("combobox", { name: "Modpack" }));
    await user.click(await screen.findByRole("option", { name: "Season 3" }));
    await pickVersion(user, "1.20.1");
    await user.type(
      screen.getByLabelText("Discord Forum Channel ID (Optional)"),
      "123456789012345678",
    );
    await user.click(screen.getByRole("button", { name: "Create Draft" }));

    await screen.findByText("Workshop page");
    expect(backend.inputsOf("admin.workshops.create")).toEqual([
      expect.objectContaining({
        modpackId: 3,
        gameVersion: "1.20.1",
        discordForumChannelId: "123456789012345678",
      }),
    ]);
  });

  it("lets the admin type a version when the list cannot be loaded", async () => {
    const { user } = renderDialog({
      "admin.workshops.listGameVersions": fails(
        "BAD_REQUEST",
        "CurseForge down",
      ),
    });

    const version = await screen.findByPlaceholderText("1.21.1");
    await user.type(version, "1.21.4");

    expect(version).toHaveProperty("value", "1.21.4");
  });

  it("waits for a name, a version and a modpack name", async () => {
    const { user } = renderDialog();

    const create = screen.getByRole("button", { name: "Create Draft" });
    await user.type(screen.getByLabelText("Name"), "Create Season");
    await pickVersion(user, "1.21.1");
    expect(create).toHaveProperty("disabled", true);

    await user.type(screen.getByLabelText("Modpack Name"), "Season 4");
    expect(create).toHaveProperty("disabled", false);
  });

  it("refuses limits outside the allowed range", async () => {
    const { user, backend } = renderDialog();

    await user.type(screen.getByLabelText("Name"), "Create Season");
    await user.type(screen.getByLabelText("Modpack Name"), "Season 4");
    await pickVersion(user, "1.21.1");
    const max = screen.getByLabelText("Suggestions per Player");
    await user.clear(max);
    await user.type(max, "30");
    await user.click(screen.getByRole("button", { name: "Create Draft" }));

    expect(
      await screen.findByText(
        "Suggestions per player must be between 1 and 25",
      ),
    ).toBeTruthy();
    expect(backend.routes()).not.toContain("admin.workshops.create");
  });
});
