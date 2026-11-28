import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { AddModDialog } from "@/features/admin/structure-packs/structure-pack-detail/components/AddModDialog";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Mods = RouterOutput["admin"]["structurePacks"]["mods"];
type CreateMod = RouterInput["admin"]["structurePacks"]["mods"]["create"];

function hit(id: number, name: string): Mods["search"][number] {
  return {
    id,
    classId: 6,
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    name,
    summary: null,
    websiteUrl: `https://www.curseforge.com/minecraft/mc-mods/${id}`,
    thumbnailUrl: null,
    primaryAuthor: null,
    downloadCount: 1000,
    inModpack: false,
  };
}

const CASTLES = hit(100, "Castles");
const TOWERS = hit(200, "Towers");

function file(
  dependencies: Mods["files"][number]["dependencies"],
): Mods["files"][number] {
  return {
    id: 5000,
    projectId: 100,
    gameId: 432,
    displayName: "Castles 2.1",
    fileName: "castles-2.1.jar",
    fileDate: "2026-11-01T10:00:00.000Z",
    releaseType: 2,
    downloadUrl: null,
    fileLength: 204_800,
    sha1: null,
    gameVersions: ["1.21.1", "NeoForge"],
    dependencies,
    fileStatus: 4,
    isAvailable: true,
    serverPackFileId: null,
    alternateFileId: null,
    parentProjectFileId: null,
    isServerPack: false,
  };
}

const LIBRARY: Mods["resolveDeps"][number] = {
  modId: 300,
  modName: "Structure Lib",
  modUrl: "https://www.curseforge.com/minecraft/mc-mods/300",
  inPack: false,
  bestFile: { id: 6000, fileName: "structure-lib-1.0.jar" },
};

const CREATED: Mods["create"] = {
  id: 1,
  packId: 7,
  curseforgeModId: 100,
  curseforgeFileId: 5000,
  fileName: "castles-2.1.jar",
  modName: "Castles",
  modUrl: null,
  thumbnailUrl: null,
  createdAt: "2026-11-28T10:00:00.000Z",
};

function renderDialog(
  answers: Record<string, unknown>,
  onOpenChange = vi.fn(),
) {
  const rendered = renderWith(
    <AddModDialog
      open
      onOpenChange={onOpenChange}
      packId={7}
      packMods={[{ curseforgeModId: TOWERS.id }]}
    />,
    {
      user: ADMIN,
      answers: {
        "admin.structurePacks.mods.search": [CASTLES, TOWERS],
        ...answers,
      },
    },
  );
  return { ...rendered, onOpenChange };
}

async function pickCastlesFile(user: ReturnType<typeof renderDialog>["user"]) {
  await user.type(
    screen.getByPlaceholderText("Search CurseForge mods..."),
    "castle",
  );
  await user.click(await screen.findByText("Castles"));
  await user.click(await screen.findByText("Castles 2.1"));
  return screen.findByRole("dialog", { name: "Dependencies" });
}

describe("AddModDialog", () => {
  it("searches curseforge and marks mods already in the pack", async () => {
    const { user, backend } = renderDialog({});

    await user.type(
      screen.getByPlaceholderText("Search CurseForge mods..."),
      "castle",
    );

    expect(await screen.findByText("2 results")).toBeTruthy();
    expect(screen.getByText("In pack")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.mods.search")).toEqual([
      { query: "castle" },
    ]);
  });

  it("does not open a mod that is already in the pack", async () => {
    const { user, backend } = renderDialog({});

    await user.type(
      screen.getByPlaceholderText("Search CurseForge mods..."),
      "tow",
    );
    await user.click(await screen.findByText("Towers"));

    expect(
      screen.getByPlaceholderText("Search CurseForge mods..."),
    ).toBeTruthy();
    expect(backend.routes()).not.toContain("admin.structurePacks.mods.files");
  });

  it("says when the search finds nothing", async () => {
    const { user } = renderDialog({ "admin.structurePacks.mods.search": [] });

    await user.type(
      screen.getByPlaceholderText("Search CurseForge mods..."),
      "zzz",
    );

    expect(await screen.findByText("No mods found")).toBeTruthy();
  });

  it("lists the files of a mod with their size and release type", async () => {
    const { user, backend } = renderDialog({
      "admin.structurePacks.mods.files": [file([])],
    });

    await user.type(
      screen.getByPlaceholderText("Search CurseForge mods..."),
      "castle",
    );
    await user.click(await screen.findByText("Castles"));

    expect(await screen.findByText("castles-2.1.jar (200 KB)")).toBeTruthy();
    expect(screen.getByText("Beta")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.mods.files")).toEqual([
      { modId: 100 },
    ]);

    await user.click(screen.getByRole("button", { name: "Back to search" }));
    expect(
      screen.getByPlaceholderText("Search CurseForge mods..."),
    ).toBeTruthy();
  });

  it("adds a mod that has no dependencies", async () => {
    const { user, backend, onOpenChange } = renderDialog({
      "admin.structurePacks.mods.files": [file([])],
      "admin.structurePacks.mods.create": CREATED,
    });

    const deps = await pickCastlesFile(user);
    expect(within(deps).getByText("No dependencies required.")).toBeTruthy();
    await user.click(within(deps).getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Added 1 mod to pack")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.mods.create")).toEqual([
      {
        packId: 7,
        curseforgeModId: 100,
        curseforgeFileId: 5000,
        fileName: "castles-2.1.jar",
        modName: "Castles",
        modUrl: CASTLES.websiteUrl,
      },
    ]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("adds the required dependencies along with the mod", async () => {
    const { user, backend } = renderDialog({
      "admin.structurePacks.mods.files": [
        file([{ projectId: 300, relationType: 3 }]),
      ],
      "admin.structurePacks.mods.resolveDeps": [LIBRARY],
      "admin.structurePacks.mods.create": CREATED,
    });

    const deps = await pickCastlesFile(user);
    expect(await within(deps).findByText("Structure Lib")).toBeTruthy();
    expect(within(deps).getByText("Required")).toBeTruthy();
    await user.click(within(deps).getByRole("button", { name: "Add 2 mods" }));

    expect(await screen.findByText("Added 2 mods to pack")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.mods.resolveDeps")).toEqual([
      { packId: 7, modIds: [300] },
    ]);
    expect(
      (backend.inputsOf("admin.structurePacks.mods.create") as CreateMod[]).map(
        (input) => input.curseforgeModId,
      ),
    ).toEqual([100, 300]);
    expect(backend.inputsOf("admin.structurePacks.mods.create")[1]).toEqual({
      packId: 7,
      curseforgeModId: 300,
      curseforgeFileId: 6000,
      fileName: "structure-lib-1.0.jar",
      modName: "Structure Lib",
      modUrl: LIBRARY.modUrl,
    });
  });

  it("leaves out an optional dependency unless it is ticked", async () => {
    const { user, backend } = renderDialog({
      "admin.structurePacks.mods.files": [
        file([{ projectId: 300, relationType: 2 }]),
      ],
      "admin.structurePacks.mods.resolveDeps": [LIBRARY],
      "admin.structurePacks.mods.create": CREATED,
    });

    const deps = await pickCastlesFile(user);
    expect(await within(deps).findByText("Optional")).toBeTruthy();
    await user.click(within(deps).getByRole("checkbox"));
    await user.click(within(deps).getByRole("checkbox"));
    await user.click(within(deps).getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Added 1 mod to pack")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.mods.create")).toHaveLength(
      1,
    );
  });

  it("reports which dependencies could not be added", async () => {
    const { user } = renderDialog({
      "admin.structurePacks.mods.files": [
        file([{ projectId: 300, relationType: 3 }]),
      ],
      "admin.structurePacks.mods.resolveDeps": [LIBRARY],
      "admin.structurePacks.mods.create": (input: CreateMod) =>
        input.curseforgeModId === 300
          ? fails("CONFLICT", "File already in pack")
          : CREATED,
    });

    const deps = await pickCastlesFile(user);
    await within(deps).findByText("Structure Lib");
    await user.click(within(deps).getByRole("button", { name: "Add 2 mods" }));

    expect(await screen.findByText("Added 1 of 2 mods")).toBeTruthy();
    expect(
      screen.getByText("Structure Lib: File already in pack"),
    ).toBeTruthy();
  });

  it("stops and keeps the dialog when the mod itself cannot be added", async () => {
    const { user, onOpenChange } = renderDialog({
      "admin.structurePacks.mods.files": [file([])],
      "admin.structurePacks.mods.create": fails(
        "CONFLICT",
        "Mod already added",
      ),
    });

    const deps = await pickCastlesFile(user);
    await user.click(within(deps).getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Mod already added")).toBeTruthy();
    await waitFor(() =>
      expect(within(deps).getByRole("button", { name: "Add" })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
