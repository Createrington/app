import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { InPackTab } from "@/features/admin/workshop/workshop-admin-detail/components/tabs/InPackTab";
import type { PackMod } from "@/features/admin/workshop/workshop-admin-detail/types";
import { ADMIN, renderWith } from "@/test/render";

type Modpacks = RouterOutput["admin"]["modpacks"];

const STAMP = "2026-11-01T12:00:00.000Z";

function modpack(curseforgeProjectId: number | null): Modpacks["list"][number] {
  return {
    id: 3,
    name: "Season 3",
    description: null,
    curseforgeProjectId,
    shipsServerPack: false,
    serverId: null,
    titleImageUrl: null,
    iconUrl: null,
    createdBy: ADMIN.discordId,
    createdAt: STAMP,
    updatedAt: STAMP,
    modCount: 1,
    liveCount: 1,
    workshops: [],
    launcherPackSlug: null,
  };
}

const RELEASE: Modpacks["listReleases"][number] = {
  id: 11,
  modpackId: 3,
  curseforgeFileId: 7011,
  serverPackFileId: null,
  version: "3.1.0",
  displayName: null,
  minecraftVersion: "1.21.1",
  modLoader: "neoforge",
  modCount: 1,
  publishedAt: STAMP,
  packFileName: null,
  packFileSize: null,
  packSha1: null,
  packDownloadUrl: null,
  javaMajorVersion: null,
  launcherReadyAt: null,
  launcherUnavailableAt: null,
  createdAt: STAMP,
  announcement: null,
};

const CREATE: PackMod = {
  id: 1,
  modpackId: 3,
  curseforgeProjectId: 101,
  origin: "import",
  workshopModId: null,
  addedBy: null,
  fileId: null,
  fileName: null,
  fileReleaseType: null,
  required: true,
  liveAt: STAMP,
  liveInVersion: "3.1.0",
  droppedFromManifestAt: null,
  createdAt: STAMP,
  updatedAt: STAMP,
  project: {
    id: 101,
    classId: 6,
    name: "Create",
    slug: "create",
    summary: null,
    thumbnailUrl: null,
    websiteUrl: null,
    primaryAuthor: null,
    downloadCount: 1000,
    dateReleased: STAMP,
    allowModDistribution: true,
    categories: [],
    environment: "both",
    environmentSource: "manual",
  },
  suggestedByName: null,
  upvoteCount: null,
  requiredBy: [],
  suggestionWorkshopId: null,
  suggestionWorkshopName: null,
};

const MANIFEST = {
  version: "3.2.0",
  files: [
    { projectID: 101, required: true },
    { projectID: 102, required: true },
  ],
};

function renderTab(
  linked: boolean,
  answers: Record<string, unknown> = {},
  rows: PackMod[] = [CREATE],
) {
  const onReconciled = vi.fn();
  const rendered = renderWith(
    <InPackTab
      workshopId={7}
      modpackId={3}
      rows={rows}
      isLoading={false}
      error={null}
      onRetry={vi.fn()}
      search=""
      onSearchChange={vi.fn()}
      onReconciled={onReconciled}
      envDisplay={new Map()}
      onSetEnvironment={vi.fn()}
    />,
    {
      user: ADMIN,
      answers: {
        "admin.modpacks.list": [modpack(linked ? 925200 : null)],
        "admin.modpacks.listReleases": [RELEASE],
        ...answers,
      },
    },
  );
  return { ...rendered, onReconciled };
}

describe("InPackTab", () => {
  it("checks a published pack against curseforge", async () => {
    const { user, backend, onReconciled } = renderTab(true, {
      "admin.modpacks.reconcile": { reconciled: true },
    });

    const check = await screen.findByRole("button", {
      name: "Check Published Pack",
    });
    await waitFor(() => expect(check).toHaveProperty("disabled", false));
    expect(screen.getByText("Published Pack (1)")).toBeTruthy();
    await user.click(check);

    expect(
      await screen.findByText("Checked against the published pack"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.reconcile")).toEqual([
      { modpackId: 3 },
    ]);
    expect(onReconciled).toHaveBeenCalled();
  });

  it("asks before a manifest replaces the members of an unpublished pack", async () => {
    const { user, backend, container } = renderTab(false, {
      "admin.modpacks.seedFromManifest": {
        modCount: 2,
        memberCount: 2,
        unresolvedProjectIds: [],
        duplicateProjectIds: [],
      },
    });

    expect(
      await screen.findByRole("button", { name: "Import manifest.json" }),
    ).toBeTruthy();
    expect(screen.getByText("Pack Members (1)")).toBeTruthy();
    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    await user.upload(
      input,
      new File([JSON.stringify(MANIFEST)], "manifest.json", {
        type: "application/json",
      }),
    );
    const confirm = await screen.findByRole("alertdialog", {
      name: "Replace the pack contents?",
    });
    expect(
      within(confirm).getByText(/already has 1 members.*"3\.2\.0".*2\s+mods/s),
    ).toBeTruthy();
    await user.click(within(confirm).getByRole("button", { name: "Import" }));

    expect(
      await screen.findByText("Imported 2 mods from the manifest"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.seedFromManifest")).toEqual([
      { modpackId: 3, manifest: MANIFEST },
    ]);
  });

  it("shows what a recorded release shipped when one is picked", async () => {
    const { user, backend } = renderTab(true, {
      "admin.modpacks.listReleaseMods": [],
    });
    await screen.findByText("Create");

    const trigger = screen
      .getAllByRole("combobox")
      .find((combobox) => combobox.textContent === "Current");
    if (!trigger) throw new Error("No release picker");
    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: /3\.1\.0/ }));

    expect(
      await screen.findByText("This release recorded no mods"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.listReleaseMods")).toEqual([
      { releaseId: 11 },
    ]);
  });
});
