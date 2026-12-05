import { Route, Routes } from "react-router";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { AdminStructurePacks } from "@/features/admin/structure-packs/admin-structure-packs";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type StructurePacks = RouterOutput["admin"]["structurePacks"];
type Pack = StructurePacks["list"][number];

const CONFIG: StructurePacks["rotation"]["config"]["get"] = {
  id: 1,
  enabled: true,
  period: "weekly",
  dayOfWeek: 1,
  dayOfMonth: 1,
  time: "18:00",
  timezone: "UTC",
  boostUnitPrice: 100,
  timeWeightMultiplier: 1,
  boostWeightPerUnit: 1,
  gracePeriodMinutes: 60,
  createdAt: "2026-10-01T10:00:00.000Z",
  updatedAt: "2026-10-01T10:00:00.000Z",
};

const HISTORY: StructurePacks["rotation"]["history"] = {
  items: [],
  pagination: { page: 0, limit: 10, total: 0, totalPages: 0 },
};

const MEDIEVAL: Pack = {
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

const DESERT: Pack = {
  ...MEDIEVAL,
  id: 8,
  name: "Desert",
  description: null,
  enabled: false,
  mods: [],
};

const OCEAN: Pack = {
  ...MEDIEVAL,
  id: 9,
  name: "Ocean",
  description: "Shipwrecks",
  isActive: true,
  lastActivatedAt: "2026-11-20T10:00:00.000Z",
  installedFiles: null,
  mods: [],
};

const EXPORT = {
  structurePacks: [
    {
      name: "Jungle",
      description: null,
      enabled: true,
      mods: [
        {
          curseforgeModId: 500,
          curseforgeFileId: 9000,
          fileName: "temples-1.0.jar",
          modName: "Temples",
          modUrl: null,
          thumbnailUrl: null,
        },
      ],
    },
  ],
};

function renderPage(answers: Record<string, unknown> = {}) {
  return renderWith(
    <Routes>
      <Route
        path="/admin/tools/structure-packs"
        element={<AdminStructurePacks />}
      />
      <Route
        path="/admin/tools/structure-packs/:id"
        element={<p>Pack page</p>}
      />
    </Routes>,
    {
      user: ADMIN,
      path: "/admin/tools/structure-packs",
      answers: {
        "admin.structurePacks.rotation.config.get": CONFIG,
        "admin.structurePacks.rotation.history": HISTORY,
        "admin.structurePacks.list": [MEDIEVAL, DESERT, OCEAN],
        ...answers,
      },
    },
  );
}

function rowOf(name: string) {
  const row = screen.getByText(name).closest("tr");
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

function filterOf(value: string) {
  const trigger = screen
    .getAllByRole("combobox")
    .find((combobox) => combobox.textContent === value);
  if (!trigger) throw new Error(`No filter showing ${value}`);
  return trigger;
}

describe("AdminStructurePacks", () => {
  it("lists every pack with its mods and when it last ran", async () => {
    renderPage();

    expect(await screen.findByText("Packs (3)")).toBeTruthy();
    const medieval = rowOf("Medieval");
    expect(within(medieval).getByText("Castles and towers")).toBeTruthy();
    expect(within(medieval).getByText("1 mod")).toBeTruthy();
    expect(within(medieval).getByText("Never")).toBeTruthy();
    expect(within(rowOf("Ocean")).getByText("Active")).toBeTruthy();
  });

  it("opens a pack when its row is clicked", async () => {
    const { user } = renderPage();

    await user.click(await screen.findByText("Medieval"));

    expect(await screen.findByText("Pack page")).toBeTruthy();
  });

  it("searches names and descriptions", async () => {
    const { user } = renderPage();
    await screen.findByText("Medieval");

    await user.type(screen.getByPlaceholderText("Search by name..."), "ship");

    expect(await screen.findByText("Packs (1)")).toBeTruthy();
    expect(screen.getByText("Ocean")).toBeTruthy();
  });

  it("narrows the list to disabled or active packs", async () => {
    const { user } = renderPage();
    await screen.findByText("Medieval");

    await user.click(filterOf("All Statuses"));
    await user.click(await screen.findByRole("option", { name: "Disabled" }));
    expect(await screen.findByText("Packs (1)")).toBeTruthy();
    expect(screen.getByText("Desert")).toBeTruthy();

    await user.click(filterOf("All Packs"));
    await user.click(await screen.findByRole("option", { name: "Active" }));
    expect(await screen.findByText("No packs match your filters")).toBeTruthy();
  });

  it("invites the first pack when there are none", async () => {
    const { user } = renderPage({ "admin.structurePacks.list": [] });

    expect(await screen.findByText("No structure packs yet")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(
      await screen.findByRole("dialog", { name: "Create Structure Pack" }),
    ).toBeTruthy();
  });

  it("offers a retry when the packs cannot be loaded", async () => {
    renderPage({
      "admin.structurePacks.list": fails(
        "BAD_REQUEST",
        "Packs are unavailable",
      ),
    });

    expect(await screen.findByText("Packs are unavailable")).toBeTruthy();
  });

  it("copies a pack as importable json", async () => {
    const { user } = renderPage();
    await screen.findByText("Medieval");

    await user.click(
      within(rowOf("Medieval")).getByRole("button", { name: "Copy" }),
    );

    expect(await screen.findByText("Copied to clipboard")).toBeTruthy();
    expect(JSON.parse(await navigator.clipboard.readText())).toEqual({
      structurePacks: [
        {
          name: "Medieval",
          description: "Castles and towers",
          enabled: true,
          mods: [
            {
              curseforgeModId: 100,
              curseforgeFileId: 5000,
              fileName: "castles-2.1.jar",
              modName: "Castles",
              modUrl: "https://www.curseforge.com/minecraft/mc-mods/castles",
              thumbnailUrl: null,
            },
          ],
        },
      ],
    });
  });

  it("imports packs from the clipboard and says what happened to each", async () => {
    const { user, backend } = renderPage({
      "admin.structurePacks.import": {
        created: ["Jungle"],
        skipped: ["Medieval"],
        failed: [],
      },
    });
    await screen.findByText("Medieval");
    await navigator.clipboard.writeText(JSON.stringify(EXPORT));

    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(
      await screen.findByText(
        "Created: Jungle. Skipped (already exist): Medieval",
      ),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.import")).toEqual([EXPORT]);
  });

  it("refuses clipboard text that is not json", async () => {
    const { user, backend } = renderPage();
    await screen.findByText("Medieval");
    await navigator.clipboard.writeText("not json");

    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(
      await screen.findByText("Could not read clipboard or invalid JSON"),
    ).toBeTruthy();
    expect(backend.routes()).not.toContain("admin.structurePacks.import");
  });

  it("refuses json that is not a structure pack export", async () => {
    const { user } = renderPage();
    await screen.findByText("Medieval");
    await navigator.clipboard.writeText(JSON.stringify({ packs: [] }));

    await user.click(screen.getByRole("button", { name: "Import" }));

    expect(await screen.findByText("Invalid structure pack JSON")).toBeTruthy();
  });

  it("disables a pack from its row menu", async () => {
    const { user, backend } = renderPage({
      "admin.structurePacks.toggleEnabled": { ...MEDIEVAL, enabled: false },
    });
    await screen.findByText("Medieval");

    await user.click(
      within(rowOf("Medieval")).getByRole("button", { name: "More actions" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Disable" }));

    expect(await screen.findByText("Pack disabled")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.toggleEnabled")).toEqual([
      { id: 7, enabled: false },
    ]);
  });

  it("will not disable or delete the active pack", async () => {
    const { user } = renderPage();
    await screen.findByText("Ocean");

    await user.click(
      within(rowOf("Ocean")).getByRole("button", { name: "More actions" }),
    );

    expect(
      (await screen.findByRole("menuitem", { name: "Disable" })).getAttribute(
        "aria-disabled",
      ),
    ).toBe("true");
    expect(
      screen
        .getByRole("menuitem", { name: "Delete" })
        .getAttribute("aria-disabled"),
    ).toBe("true");
  });

  it("deletes a pack after confirming", async () => {
    const { user, backend } = renderPage({
      "admin.structurePacks.delete": undefined,
    });
    await screen.findByText("Desert");

    await user.click(
      within(rowOf("Desert")).getByRole("button", { name: "More actions" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const confirm = await screen.findByRole("alertdialog", {
      name: 'Delete "Desert"?',
    });
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Pack deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.delete")).toEqual([
      { id: 8 },
    ]);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });
});
