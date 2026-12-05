import { Route, Routes } from "react-router";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { AdminWorkshop } from "@/features/admin/workshop/admin-workshop";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Workshop = RouterOutput["admin"]["workshops"]["list"][number];
type Flags = RouterOutput["admin"]["features"]["list"];

const STAMP = "2026-11-01T10:00:00.000Z";

const OPEN: Workshop = {
  id: 9,
  name: "Create Season",
  slug: "create-season",
  description: null,
  status: "open",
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
  modCount: 12,
};

const ARCHIVED: Workshop = {
  ...OPEN,
  id: 8,
  name: "Old Season",
  slug: "old-season",
  status: "archived",
  modLoaderType: 1,
};

const FLAGS: Flags = [
  {
    name: "workshop",
    enabled: true,
    description: null,
    createdAt: STAMP,
    updatedAt: STAMP,
  },
];

function renderPage(answers: Record<string, unknown> = {}) {
  return renderWith(
    <Routes>
      <Route path="/admin/tools/workshop" element={<AdminWorkshop />} />
      <Route
        path="/admin/tools/workshop/:slug"
        element={<p>Workshop page</p>}
      />
    </Routes>,
    {
      user: ADMIN,
      path: "/admin/tools/workshop",
      answers: {
        "admin.workshops.list": [OPEN, ARCHIVED],
        "admin.features.list": FLAGS,
        "admin.modpacks.list": [],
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

describe("AdminWorkshop", () => {
  it("lists every workshop with its status, version and loader", async () => {
    renderPage();

    expect(await screen.findByText("Workshops (2)")).toBeTruthy();
    const open = rowOf("Create Season");
    expect(within(open).getByText("/create-season")).toBeTruthy();
    expect(within(open).getByText("1.21.1")).toBeTruthy();
    expect(within(open).getByText("NeoForge")).toBeTruthy();
    expect(within(rowOf("Old Season")).getByText("Forge")).toBeTruthy();
  });

  it("opens a workshop by its slug", async () => {
    const { user } = renderPage();

    await user.click(await screen.findByText("Create Season"));

    expect(await screen.findByText("Workshop page")).toBeTruthy();
  });

  it("shows which features are on and switches one", async () => {
    const { user, backend } = renderPage({
      "admin.features.set": {
        ...FLAGS[0],
        name: "modpack_changelog",
        enabled: true,
      },
    });

    const workshop = screen.getByRole("switch", { name: "Workshop" });
    await waitFor(() => expect(workshop).toHaveProperty("ariaChecked", "true"));
    const changelog = screen.getByRole("switch", { name: "Changelog Posts" });
    expect(changelog).toHaveProperty("ariaChecked", "false");
    await user.click(changelog);

    expect(await screen.findByText("Changelog Posts enabled")).toBeTruthy();
    expect(backend.inputsOf("admin.features.set")).toEqual([
      {
        name: "modpack_changelog",
        enabled: true,
        description:
          "Release changelogs posted to the Discord changelog channel",
      },
    ]);
  });

  it("only deletes an archived workshop, after confirming", async () => {
    const { user, backend } = renderPage({
      "admin.workshops.delete": undefined,
    });
    await screen.findByText("Create Season");

    expect(
      within(rowOf("Create Season")).getByRole("button", {
        name: "Only archived workshops can be deleted",
      }),
    ).toHaveProperty("disabled", true);
    await user.click(
      within(rowOf("Old Season")).getByRole("button", { name: "Delete" }),
    );
    const confirm = await screen.findByRole("alertdialog", {
      name: 'Delete "Old Season"?',
    });
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Workshop deleted")).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.delete")).toEqual([
      { workshopId: 8 },
    ]);
  });

  it("opens the settings of a workshop", async () => {
    const { user } = renderPage();
    await screen.findByText("Create Season");

    await user.click(
      within(rowOf("Create Season")).getByRole("button", { name: "Edit" }),
    );

    expect(await screen.findByLabelText("URL Slug")).toHaveProperty(
      "value",
      "create-season",
    );
  });

  it("offers to create the first workshop", async () => {
    const { user } = renderPage({
      "admin.workshops.list": [],
      "admin.workshops.listGameVersions": ["1.21.1"],
    });

    expect(await screen.findByText("No workshops yet")).toBeTruthy();
    await user.click(screen.getAllByRole("button", { name: "Add" })[0]);

    expect(
      await screen.findByRole("dialog", { name: "New Workshop" }),
    ).toBeTruthy();
  });

  it("shows why the workshops could not be loaded", async () => {
    renderPage({
      "admin.workshops.list": fails("BAD_REQUEST", "Workshops unavailable"),
    });

    expect(await screen.findByText("Workshops unavailable")).toBeTruthy();
  });
});
