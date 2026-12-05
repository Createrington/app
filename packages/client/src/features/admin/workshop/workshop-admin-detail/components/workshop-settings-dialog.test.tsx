import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { WorkshopSettingsDialog } from "@/features/admin/workshop/workshop-admin-detail/components/workshop-settings-dialog";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Workshop = RouterOutput["admin"]["workshops"]["list"][number];
type Modpack = RouterOutput["admin"]["modpacks"]["list"][number];

const STAMP = "2026-11-01T10:00:00.000Z";

const WORKSHOP: Workshop = {
  id: 9,
  name: "Create Season",
  slug: "create-season",
  description: "Pick what ships next",
  status: "open",
  gameVersion: "1.21.1",
  modLoaderType: 6,
  classId: 6,
  baseModpackProjectId: 1234,
  modpackId: 3,
  maxModsPerUser: 5,
  maxUpvotesPerUser: 5,
  discordForumChannelId: null,
  createdBy: ADMIN.discordId,
  createdAt: STAMP,
  updatedAt: STAMP,
  modCount: 0,
};

const MODPACK: Modpack = {
  id: 3,
  name: "Season 3",
  description: null,
  curseforgeProjectId: 925200,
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

function renderDialog({
  hasMods = false,
  answers = {},
}: { hasMods?: boolean; answers?: Record<string, unknown> } = {}) {
  const onOpenChange = vi.fn();
  const onSlugChange = vi.fn();
  const rendered = renderWith(
    <WorkshopSettingsDialog
      open
      onOpenChange={onOpenChange}
      workshop={WORKSHOP}
      hasMods={hasMods}
      onSlugChange={onSlugChange}
    />,
    {
      user: ADMIN,
      answers: { "admin.modpacks.list": [MODPACK], ...answers },
    },
  );
  return { ...rendered, onOpenChange, onSlugChange };
}

describe("WorkshopSettingsDialog", () => {
  it("fills the form from the workshop and its modpack", async () => {
    renderDialog();

    expect(await screen.findByLabelText("Name")).toHaveProperty(
      "value",
      "Create Season",
    );
    expect(
      screen.getByLabelText("Published Modpack Project ID (Optional)"),
    ).toHaveProperty("value", "925200");
    expect(screen.getByLabelText("Base Modpack ID (Optional)")).toHaveProperty(
      "value",
      "1234",
    );
  });

  it("saves the workshop and reports a new slug", async () => {
    const { user, backend, onOpenChange, onSlugChange } = renderDialog({
      answers: {
        "admin.workshops.update": { ...WORKSHOP, slug: "create-season-2" },
      },
    });

    const slug = await screen.findByLabelText("URL Slug");
    await user.clear(slug);
    await user.type(slug, "Create Season 2");
    expect(slug).toHaveProperty("value", "create-season-2");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Workshop settings saved")).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.update")).toEqual([
      {
        workshopId: 9,
        patch: {
          name: "Create Season",
          slug: "create-season-2",
          description: "Pick what ships next",
          maxModsPerUser: 5,
          maxUpvotesPerUser: 5,
          discordForumChannelId: null,
          baseModpackProjectId: 1234,
        },
      },
    ]);
    expect(onSlugChange).toHaveBeenCalledWith("create-season-2");
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(backend.routes()).not.toContain("admin.modpacks.update");
  });

  it("moves the published pack id onto the modpack when it changed", async () => {
    const { user, backend } = renderDialog({
      answers: {
        "admin.workshops.update": WORKSHOP,
        "admin.modpacks.update": { ...MODPACK, curseforgeProjectId: null },
      },
    });

    await user.clear(
      await screen.findByLabelText("Published Modpack Project ID (Optional)"),
    );
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Workshop settings saved")).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.update")).toEqual([
      { modpackId: 3, patch: { curseforgeProjectId: null } },
    ]);
  });

  it("leaves the base modpack alone once the workshop has mods", async () => {
    const { user, backend } = renderDialog({
      hasMods: true,
      answers: { "admin.workshops.update": WORKSHOP },
    });

    await screen.findByLabelText("Name");
    expect(screen.queryByLabelText("Base Modpack ID (Optional)")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.workshops.update")).toHaveLength(1),
    );
    const [{ patch }] = backend.inputsOf("admin.workshops.update") as {
      patch: Record<string, unknown>;
    }[];
    expect(patch).not.toHaveProperty("baseModpackProjectId");
  });

  it("refuses a slug with characters a url cannot carry", async () => {
    const { user, backend } = renderDialog();

    const slug = await screen.findByLabelText("URL Slug");
    await user.clear(slug);
    await user.type(slug, "café");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText(
        "Slug may only contain lowercase letters, numbers, and hyphens",
      ),
    ).toBeTruthy();
    expect(backend.routes()).not.toContain("admin.workshops.update");
  });

  it("stays open with the error when the save is refused", async () => {
    const { user, backend, onOpenChange } = renderDialog({
      answers: {
        "admin.workshops.update": fails("CONFLICT", "Slug is already taken"),
      },
    });

    await user.clear(
      await screen.findByLabelText("Published Modpack Project ID (Optional)"),
    );
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Slug is already taken")).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(backend.routes()).not.toContain("admin.modpacks.update");
  });
});
