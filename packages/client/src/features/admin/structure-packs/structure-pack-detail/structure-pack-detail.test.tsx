import { Route, Routes } from "react-router";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { StructurePackDetail } from "@/features/admin/structure-packs/structure-pack-detail/structure-pack-detail";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Pack = RouterOutput["admin"]["structurePacks"]["get"];

const PACK: Pack = {
  id: 7,
  name: "Medieval",
  description: "Castles and towers",
  enabled: true,
  isActive: false,
  lastActivatedAt: null,
  installedFiles: null,
  deletedAt: null,
  createdAt: "2026-10-01T10:00:00.000Z",
  updatedAt: "2026-10-01T10:00:00.000Z",
  mods: [
    {
      id: 1,
      packId: 7,
      curseforgeModId: 100,
      curseforgeFileId: 5000,
      fileName: "castles-2.1.jar",
      modName: "Castles",
      modUrl: "https://www.curseforge.com/minecraft/mc-mods/castles",
      thumbnailUrl: null,
      createdAt: "2026-10-01T10:00:00.000Z",
    },
  ],
};

function renderDetail(answers: Record<string, unknown>, id = "7") {
  return renderWith(
    <Routes>
      <Route
        path="/admin/tools/structure-packs/:id"
        element={<StructurePackDetail />}
      />
      <Route path="/admin/tools/structure-packs" element={<p>Pack list</p>} />
    </Routes>,
    { user: ADMIN, path: `/admin/tools/structure-packs/${id}`, answers },
  );
}

describe("StructurePackDetail", () => {
  it("shows the pack with its mods", async () => {
    const { backend } = renderDetail({ "admin.structurePacks.get": PACK });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Medieval" }),
    ).toBeTruthy();
    expect(screen.getByText("Castles and towers")).toBeTruthy();
    expect(screen.getByText("castles-2.1.jar")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "CurseForge" }).getAttribute("href"),
    ).toBe(PACK.mods[0].modUrl);
    expect(backend.inputsOf("admin.structurePacks.get")).toEqual([{ id: 7 }]);
  });

  it("says when the pack has no mods", async () => {
    renderDetail({ "admin.structurePacks.get": { ...PACK, mods: [] } });

    expect(await screen.findByText("No mods added yet")).toBeTruthy();
  });

  it("says the pack is gone when the server cannot find it", async () => {
    renderDetail({
      "admin.structurePacks.get": fails(
        "NOT_FOUND",
        "Structure pack 7 not found",
      ),
    });

    expect(await screen.findByText("Pack not found")).toBeTruthy();
  });

  it("offers a retry for any other failure", async () => {
    renderDetail({
      "admin.structurePacks.get": fails("BAD_REQUEST", "Pack is unavailable"),
    });

    expect(await screen.findByText("Pack is unavailable")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("disables the pack from the enabled box", async () => {
    const { user, backend } = renderDetail({
      "admin.structurePacks.get": PACK,
      "admin.structurePacks.toggleEnabled": { ...PACK, enabled: false },
    });

    await user.click(await screen.findByRole("checkbox", { name: "Enabled" }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.structurePacks.toggleEnabled")).toEqual([
        { id: 7, enabled: false },
      ]),
    );
  });

  it("locks the active pack against disabling and deleting", async () => {
    renderDetail({
      "admin.structurePacks.get": { ...PACK, isActive: true },
    });

    expect(
      await screen.findByRole("checkbox", { name: "Enabled" }),
    ).toHaveProperty("disabled", true);
    expect(screen.getByText("Active")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("locks the mods of the active pack", async () => {
    renderDetail({
      "admin.structurePacks.get": { ...PACK, isActive: true },
    });

    expect(
      await screen.findByText(
        "This pack is live on the server. Clear or rotate it to change its mods.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
  });

  it("deletes the pack after confirming and returns to the list", async () => {
    const { user, backend } = renderDetail({
      "admin.structurePacks.get": PACK,
      "admin.structurePacks.delete": undefined,
    });

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Pack list")).toBeTruthy();
    expect(screen.getByText("Pack deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.delete")).toEqual([
      { id: 7 },
    ]);
  });

  it("renames the pack from the edit dialog", async () => {
    const { user, backend } = renderDetail({
      "admin.structurePacks.get": PACK,
      "admin.structurePacks.update": { ...PACK, name: "Castles" },
    });

    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit Pack" });
    const name = within(dialog).getByLabelText("Name");
    expect(name).toHaveProperty("value", "Medieval");
    await user.clear(name);
    await user.type(name, "Castles");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Pack updated")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.update")).toEqual([
      { id: 7, name: "Castles", description: "Castles and towers" },
    ]);
  });

  it("opens the remove dialog for a mod", async () => {
    const { user } = renderDetail({
      "admin.structurePacks.get": PACK,
      "admin.structurePacks.mods.checkDeleteDeps": { deps: [], dependents: [] },
    });

    await user.click(await screen.findByRole("button", { name: "Remove" }));

    expect(
      await screen.findByRole("dialog", { name: "Remove Mod" }),
    ).toBeTruthy();
  });

  it("opens the curseforge search to add a mod", async () => {
    const { user } = renderDetail({ "admin.structurePacks.get": PACK });

    await user.click(await screen.findByRole("button", { name: "Add" }));

    expect(
      await screen.findByPlaceholderText("Search CurseForge..."),
    ).toBeTruthy();
  });
});
