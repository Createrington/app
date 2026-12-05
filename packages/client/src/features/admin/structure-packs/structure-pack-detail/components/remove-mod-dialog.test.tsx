import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { RemoveModDialog } from "@/features/admin/structure-packs/structure-pack-detail/components/remove-mod-dialog";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type DeleteDeps =
  RouterOutput["admin"]["structurePacks"]["mods"]["checkDeleteDeps"];
type DeleteMod = RouterInput["admin"]["structurePacks"]["mods"]["delete"];

const PACK_MODS = [
  { id: 1, curseforgeModId: 100, modName: "Castles" },
  { id: 2, curseforgeModId: 300, modName: "Structure Lib" },
  { id: 3, curseforgeModId: 400, modName: "Config Lib" },
];

const TARGET = { modId: 1, modName: "Castles", fileName: "castles-2.1.jar" };

const DEPS: DeleteDeps = {
  deps: [
    { modId: 300, modName: "Structure Lib", safe: true, neededBy: [] },
    { modId: 400, modName: "Config Lib", safe: false, neededBy: ["Towers"] },
  ],
  dependents: [],
};

function renderDialog(
  answers: Record<string, unknown>,
  onOpenChange = vi.fn(),
) {
  const rendered = renderWith(
    <RemoveModDialog
      target={TARGET}
      onOpenChange={onOpenChange}
      packId={7}
      packMods={PACK_MODS}
    />,
    { user: ADMIN, answers },
  );
  return { ...rendered, onOpenChange };
}

describe("RemoveModDialog", () => {
  it("removes the unused dependencies along with the mod", async () => {
    const { user, backend, onOpenChange } = renderDialog({
      "admin.structurePacks.mods.checkDeleteDeps": DEPS,
      "admin.structurePacks.mods.delete": undefined,
    });

    const dialog = await screen.findByRole("dialog", { name: "Remove Mod" });
    expect(within(dialog).getByText("castles-2.1.jar")).toBeTruthy();
    expect(await within(dialog).findByText("Needed by Towers")).toBeTruthy();
    await user.click(
      within(dialog).getByRole("button", { name: "Remove 2 mods" }),
    );

    expect(await screen.findByText("Removed 2 mods from pack")).toBeTruthy();
    expect(
      backend.inputsOf("admin.structurePacks.mods.checkDeleteDeps"),
    ).toEqual([{ packId: 7, modId: 1 }]);
    expect(backend.inputsOf("admin.structurePacks.mods.delete")).toEqual([
      { packId: 7, modId: 2 },
      { packId: 7, modId: 1 },
    ]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("keeps a dependency the admin unticks", async () => {
    const { user, backend } = renderDialog({
      "admin.structurePacks.mods.checkDeleteDeps": DEPS,
      "admin.structurePacks.mods.delete": undefined,
    });

    const dialog = await screen.findByRole("dialog", { name: "Remove Mod" });
    await user.click(await within(dialog).findByRole("checkbox"));
    await user.click(within(dialog).getByRole("button", { name: "Remove" }));

    expect(await screen.findByText("Removed 1 mod from pack")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.mods.delete")).toEqual([
      { packId: 7, modId: 1 },
    ]);
  });

  it("warns when other mods depend on the one being removed", async () => {
    renderDialog({
      "admin.structurePacks.mods.checkDeleteDeps": {
        deps: [],
        dependents: [{ modName: "Castle Addons", relationType: 3 }],
      } satisfies DeleteDeps,
    });

    expect(await screen.findByText("Other mods depend on this")).toBeTruthy();
    expect(screen.getByText("Castle Addons")).toBeTruthy();
    expect(screen.getByText("No removable dependencies.")).toBeTruthy();
  });

  it("says the mod is safe to remove when nothing is tied to it", async () => {
    renderDialog({
      "admin.structurePacks.mods.checkDeleteDeps": {
        deps: [],
        dependents: [],
      } satisfies DeleteDeps,
    });

    expect(
      await screen.findByText("No dependency conflicts, safe to remove."),
    ).toBeTruthy();
  });

  it("keeps the dialog open when nothing could be removed", async () => {
    const { user, onOpenChange } = renderDialog({
      "admin.structurePacks.mods.checkDeleteDeps": { deps: [], dependents: [] },
      "admin.structurePacks.mods.delete": fails("NOT_FOUND", "Mod not found"),
    });

    const dialog = await screen.findByRole("dialog", { name: "Remove Mod" });
    const remove = within(dialog).getByRole("button", { name: "Remove" });
    await waitFor(() => expect(remove).toHaveProperty("disabled", false));
    await user.click(remove);

    expect(await screen.findByText("Castles: Mod not found")).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("reports a partial removal", async () => {
    const { user, onOpenChange } = renderDialog({
      "admin.structurePacks.mods.checkDeleteDeps": DEPS,
      "admin.structurePacks.mods.delete": (input: DeleteMod) =>
        input.modId === 2 ? fails("NOT_FOUND", "Mod not found") : undefined,
    });

    const dialog = await screen.findByRole("dialog", { name: "Remove Mod" });
    await within(dialog).findByText("Structure Lib");
    await user.click(
      within(dialog).getByRole("button", { name: "Remove 2 mods" }),
    );

    expect(await screen.findByText("Removed 1 of 2 mods")).toBeTruthy();
    expect(screen.getByText("Structure Lib: Mod not found")).toBeTruthy();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
