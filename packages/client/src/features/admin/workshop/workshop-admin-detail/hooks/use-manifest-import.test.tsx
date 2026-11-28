import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { useManifestImport } from "@/features/admin/workshop/workshop-admin-detail/hooks/use-manifest-import";
import { ADMIN, renderHookWith } from "@/test/render";

type SeedResult = RouterOutput["admin"]["modpacks"]["seedFromManifest"];

const MANIFEST = {
  version: "3.2.0",
  minecraft: { version: "1.21.1", modLoaders: [{ id: "neoforge-21.1.80" }] },
  files: [
    { projectID: 328085, required: true },
    { projectID: 394468, required: false },
  ],
};

function manifestFile(content: unknown, name = "manifest.json") {
  return new File(
    [typeof content === "string" ? content : JSON.stringify(content)],
    name,
    { type: "application/json" },
  );
}

function seed(extra: Partial<SeedResult> = {}): SeedResult {
  return {
    modCount: 2,
    memberCount: 2,
    unresolvedProjectIds: [],
    duplicateProjectIds: [],
    ...extra,
  };
}

function setup(memberCount: number | null, result: SeedResult = seed()) {
  const onImported = vi.fn();
  const rendered = renderHookWith(
    () => useManifestImport({ modpackId: 3, memberCount, onImported }),
    {
      user: ADMIN,
      answers: { "admin.modpacks.seedFromManifest": result },
    },
  );
  return { ...rendered, onImported };
}

describe("useManifestImport", () => {
  it("seeds an empty pack straight from the manifest", async () => {
    const { result, backend, onImported } = setup(0);

    await act(() => result.current.importFile(manifestFile(MANIFEST)));

    expect(
      await screen.findByText("Imported 2 mods from the manifest"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.seedFromManifest")).toEqual([
      { modpackId: 3, manifest: MANIFEST },
    ]);
    expect(onImported).toHaveBeenCalledOnce();
  });

  it("holds the manifest for confirmation when the pack already has members", async () => {
    const { result, backend } = setup(40);

    await act(() => result.current.importFile(manifestFile(MANIFEST)));

    expect(result.current.pendingManifest).toEqual(MANIFEST);
    expect(backend.routes()).toEqual([]);

    await act(async () => {
      await result.current.confirmPending();
    });

    expect(backend.inputsOf("admin.modpacks.seedFromManifest")).toHaveLength(1);
  });

  it("forgets a held manifest when cancelled", async () => {
    const { result } = setup(40);

    await act(() => result.current.importFile(manifestFile(MANIFEST)));
    act(() => result.current.cancelPending());

    expect(result.current.pendingManifest).toBeNull();
  });

  it("warns about projects curseforge could not resolve", async () => {
    const { result } = setup(
      0,
      seed({ memberCount: 1, unresolvedProjectIds: [394468] }),
    );

    await act(() => result.current.importFile(manifestFile(MANIFEST)));

    expect(
      await screen.findByText(
        "Imported 1 mods, 1 could not be resolved on CurseForge",
      ),
    ).toBeTruthy();
  });

  it("warns about projects listed twice", async () => {
    const { result } = setup(0, seed({ duplicateProjectIds: [328085] }));

    await act(() => result.current.importFile(manifestFile(MANIFEST)));

    expect(
      await screen.findByText(
        "Imported 2 mods, 1 listed more than once in the manifest and were merged",
      ),
    ).toBeTruthy();
  });

  it("refuses a file that is not json", async () => {
    const { result, backend } = setup(0);

    await act(() => result.current.importFile(manifestFile("{nope")));

    expect(
      await screen.findByText("Could not read that file as JSON"),
    ).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });

  it("refuses json that is not a modpack manifest", async () => {
    const { result } = setup(0);

    await act(() => result.current.importFile(manifestFile({ files: [] })));

    expect(
      await screen.findByText(
        "That file does not look like a modpack manifest.json",
      ),
    ).toBeTruthy();
  });

  it("refuses a file too large to be a manifest", async () => {
    const { result } = setup(0);
    const huge = manifestFile("x");
    Object.defineProperty(huge, "size", { value: 6 * 1024 * 1024 });

    await act(() => result.current.importFile(huge));

    expect(
      await screen.findByText(
        "That file is too large to be a modpack manifest.json",
      ),
    ).toBeTruthy();
  });

  it("waits for the member count before importing", async () => {
    const { result, backend } = setup(null);

    await act(() => result.current.importFile(manifestFile(MANIFEST)));

    expect(
      await screen.findByText(
        "Wait for the pack members to load, then import again",
      ),
    ).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });
});
