import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { OwnerLauncherPacks } from "@/features/admin/owner/OwnerLauncherPacks";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Packs = RouterOutput["owner"]["launcherPacks"];
type Pack = Packs["list"]["packs"][number];

const MAIN: Pack = {
  id: 1,
  slug: "createrington",
  source: "curseforge",
  position: 0,
  enabled: true,
  createdAt: "2026-06-01T10:00:00.000Z",
  modpack: {
    id: 4,
    name: "Rails 'n Sails",
    curseforgeProjectId: 123456,
    serverId: 1,
  },
  latestVersion: "1.4.0",
};

const TEST: Pack = {
  ...MAIN,
  id: 2,
  slug: "createrington-test",
  source: "sandbox",
  position: 1,
  enabled: false,
  modpack: { id: 5, name: "Test Pack", curseforgeProjectId: null, serverId: 2 },
  latestVersion: null,
};

function renderPage(answers: Record<string, unknown> = {}) {
  return renderWith(<OwnerLauncherPacks />, {
    answers: {
      "owner.launcherPacks.list": { packs: [MAIN, TEST] },
      ...answers,
    },
    user: ADMIN,
  });
}

function rowOf(slug: string) {
  return screen.getByText(slug).closest("tr")!;
}

describe("OwnerLauncherPacks", () => {
  it("lists the packs in launcher order with where their releases come from", async () => {
    renderPage();

    await screen.findByText("createrington-test");
    const main = rowOf("createrington");
    expect(within(main).getByText("1")).toBeTruthy();
    expect(within(main).getByText("CurseForge #123456")).toBeTruthy();
    expect(within(main).getByText("1.4.0")).toBeTruthy();
    const test = rowOf("createrington-test");
    expect(within(test).getByText("No CurseForge project")).toBeTruthy();
    expect(within(test).getByText("Sandbox")).toBeTruthy();
    expect(within(test).getByText("None ready")).toBeTruthy();
  });

  it("hides a pack from the launcher", async () => {
    const { user, backend } = renderPage({
      "owner.launcherPacks.setEnabled": { ...MAIN, enabled: false },
    });

    await user.click(
      await screen.findByRole("switch", {
        name: 'Hide "createrington" in the launcher',
      }),
    );

    expect(
      await screen.findByText('Disabled "createrington" in the launcher'),
    ).toBeTruthy();
    expect(backend.inputsOf("owner.launcherPacks.setEnabled")).toEqual([
      { id: 1, enabled: false },
    ]);
  });

  it("moves a pack down the list", async () => {
    const { user, backend } = renderPage({
      "owner.launcherPacks.reorder": { packs: [] },
    });

    await screen.findByText("createrington-test");
    expect(
      within(rowOf("createrington")).getByRole<HTMLButtonElement>("button", {
        name: "Move up",
      }).disabled,
    ).toBe(true);
    await user.click(
      within(rowOf("createrington")).getByRole("button", {
        name: "More actions",
      }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: "Move down" }),
    );

    expect(await screen.findByText("Launcher packs reordered")).toBeTruthy();
    expect(backend.inputsOf("owner.launcherPacks.reorder")).toEqual([
      { ids: [2, 1] },
    ]);
  });

  it("stops offering a pack after the owner confirms", async () => {
    const { user, backend } = renderPage({
      "owner.launcherPacks.delete": TEST,
    });

    await screen.findByText("createrington-test");
    await user.click(
      within(rowOf("createrington-test")).getByRole("button", {
        name: "More actions",
      }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Remove" }));
    expect(
      screen.getByRole("alertdialog", {
        name: 'Stop offering "createrington-test"?',
      }),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(
      await screen.findByText('No longer offering "createrington-test"'),
    ).toBeTruthy();
    expect(backend.inputsOf("owner.launcherPacks.delete")).toEqual([{ id: 2 }]);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("says when no pack is offered", async () => {
    renderPage({ "owner.launcherPacks.list": { packs: [] } });

    expect(
      await screen.findByText(
        "No pack is offered yet. Offer a modpack to list it in the launcher.",
      ),
    ).toBeTruthy();
  });

  it("shows the error when the packs fail to load", async () => {
    renderPage({
      "owner.launcherPacks.list": fails(
        "SERVICE_UNAVAILABLE",
        "Launcher is not configured",
      ),
    });

    expect(
      await screen.findByText(
        "Failed to load the launcher packs: Launcher is not configured",
      ),
    ).toBeTruthy();
  });

  it("opens the dialog to offer a modpack", async () => {
    const { user } = renderPage({
      "owner.launcherPacks.candidates": { modpacks: [] },
    });

    await screen.findByText("createrington-test");
    await user.click(screen.getByRole("button", { name: "Offer a modpack" }));

    expect(
      screen.getByRole("dialog", { name: "Offer a modpack to the launcher" }),
    ).toBeTruthy();
  });
});
