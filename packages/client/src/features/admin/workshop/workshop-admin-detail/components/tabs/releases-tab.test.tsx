import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { ReleasesTab } from "@/features/admin/workshop/workshop-admin-detail/components/tabs/releases-tab";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Modpacks = RouterOutput["admin"]["modpacks"];
type Release = Modpacks["listReleases"][number];
type Diff = Modpacks["releaseDiff"];
type Entry = Diff["added"][number];

const STAMP = "2026-11-20T10:00:00.000Z";

function release(id: number, version: string | null): Release {
  return {
    id,
    modpackId: 3,
    curseforgeFileId: 7000 + id,
    serverPackFileId: null,
    version,
    displayName: version ? `Createrington ${version}` : null,
    minecraftVersion: "1.21.1",
    modLoader: "neoforge",
    modCount: 120,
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
}

function entry(name: string, extra: Partial<Entry> = {}): Entry {
  return {
    curseforgeProjectId: name.length,
    fileId: 1,
    fileName: `${name.toLowerCase()}-2.0.jar`,
    displayName: null,
    fileReleaseType: 1,
    fileDate: STAMP,
    required: true,
    classId: 6,
    projectName: name,
    projectSlug: name.toLowerCase(),
    thumbnailUrl: null,
    websiteUrl: null,
    previousFile: null,
    ...extra,
  };
}

const NEW = release(2, "3.2.0");
const OLD = release(1, "3.1.0");

function renderTab(answers: Record<string, unknown>) {
  return renderWith(<ReleasesTab modpackId={3} />, { user: ADMIN, answers });
}

describe("ReleasesTab", () => {
  it("lists each recorded build with its mods and announcement", async () => {
    const { backend } = renderTab({
      "admin.modpacks.listReleases": [
        { ...NEW, announcement: { parts: 3, sent: 1, presets: [] } },
        { ...OLD, announcement: { parts: 2, sent: 2, presets: [] } },
        release(0, null),
      ],
    });

    expect(await screen.findByText("Release History (3)")).toBeTruthy();
    expect(screen.getByText("3.2.0")).toBeTruthy();
    expect(screen.getByText("Announcing 1/3")).toBeTruthy();
    expect(screen.getByText("Announced")).toBeTruthy();
    expect(screen.getByText("Unversioned")).toBeTruthy();
    expect(screen.getAllByText("120 mods · 1.21.1 · neoforge")).toHaveLength(3);
    expect(backend.inputsOf("admin.modpacks.listReleases")).toEqual([
      { modpackId: 3 },
    ]);
  });

  it("opens the changes of a build against the one before it", async () => {
    const { user, backend } = renderTab({
      "admin.modpacks.listReleases": [NEW],
      "admin.modpacks.releaseDiff": {
        release: NEW,
        previous: OLD,
        added: [entry("Sodium")],
        updated: [
          entry("Create", {
            fileId: 2,
            fileName: "create-6.1.jar",
            previousFile: { ...entry("Create"), fileName: "create-6.0.jar" },
          }),
          entry("Jade", {
            required: false,
            previousFile: { ...entry("Jade"), required: true },
          }),
        ],
        removed: [entry("Optifine")],
        unchanged: 117,
      } satisfies Diff,
    });

    await user.click(await screen.findByRole("button", { name: /3\.2\.0/ }));

    expect(await screen.findByText("Added 1")).toBeTruthy();
    expect(screen.getByText("Updated 2")).toBeTruthy();
    expect(screen.getByText("Removed 1")).toBeTruthy();
    expect(screen.getByText("create-6.0.jar")).toBeTruthy();
    expect(screen.getByText("create-6.1.jar")).toBeTruthy();
    expect(screen.getByText("Enabled")).toBeTruthy();
    expect(screen.getByText("117 unchanged")).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.releaseDiff")).toEqual([
      { releaseId: 2 },
    ]);

    await user.click(screen.getByRole("button", { name: /3\.2\.0/ }));
    expect(screen.getByText("Changes")).toBeTruthy();
  });

  it("explains that the first build has nothing to compare against", async () => {
    const { user } = renderTab({
      "admin.modpacks.listReleases": [OLD],
      "admin.modpacks.releaseDiff": {
        release: OLD,
        previous: null,
        added: [],
        updated: [],
        removed: [],
        unchanged: 0,
      } satisfies Diff,
    });

    await user.click(await screen.findByRole("button", { name: /3\.1\.0/ }));

    expect(await screen.findByText(/First recorded release/)).toBeTruthy();
  });

  it("says when a build changed nothing", async () => {
    const { user } = renderTab({
      "admin.modpacks.listReleases": [NEW],
      "admin.modpacks.releaseDiff": {
        release: NEW,
        previous: OLD,
        added: [],
        updated: [],
        removed: [],
        unchanged: 120,
      } satisfies Diff,
    });

    await user.click(await screen.findByRole("button", { name: /3\.2\.0/ }));

    expect(
      await screen.findByText("Nothing changed against 3.1.0."),
    ).toBeTruthy();
  });

  it("says when no build has been recorded", async () => {
    renderTab({ "admin.modpacks.listReleases": [] });

    expect(
      await screen.findByText("No published builds recorded yet"),
    ).toBeTruthy();
  });

  it("shows why the releases could not be loaded", async () => {
    renderTab({
      "admin.modpacks.listReleases": fails(
        "BAD_REQUEST",
        "Releases unavailable",
      ),
    });

    expect(await screen.findByText("Releases unavailable")).toBeTruthy();
  });
});
