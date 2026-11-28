import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { IssuesTab } from "@/features/admin/workshop/workshop-admin-detail/components/tabs/IssuesTab";
import type { AttentionItem } from "@/features/admin/workshop/workshop-admin-detail/types";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

const DROPPED: AttentionItem = {
  type: "dropped_from_pack",
  curseforgeProjectId: 1,
  name: "Sodium",
  websiteUrl: "https://www.curseforge.com/minecraft/mc-mods/sodium",
  modpackModId: 40,
  workshopModId: 4,
  droppedAt: "2026-11-20T10:00:00.000Z",
};

const GAP: AttentionItem = {
  type: "rejected_dependency",
  curseforgeProjectId: 2,
  name: "Flywheel",
  websiteUrl: null,
  workshopModId: 5,
  requiredBy: [
    { curseforgeProjectId: 900, name: "Create" },
    { curseforgeProjectId: 901, name: "Steam 'n' Rails" },
  ],
};

const UNFLAGGED: AttentionItem = {
  type: "environment_unspecified",
  curseforgeProjectId: 3,
  name: "Jade",
  websiteUrl: null,
  workshopModId: null,
};

function renderTab(
  items: AttentionItem[],
  answers: Record<string, unknown> = {},
  error: string | null = null,
) {
  const props = {
    onRetry: vi.fn(),
    onView: vi.fn(),
    onResolved: vi.fn(),
    onSetEnvironment: vi.fn(),
  };
  const rendered = renderWith(
    <IssuesTab
      workshopId={7}
      items={items}
      isLoading={false}
      error={error}
      unresolvedCount={items.length}
      envDisplay={new Map()}
      {...props}
    />,
    { user: ADMIN, answers },
  );
  return { ...rendered, ...props };
}

function rowOf(name: string) {
  const row = screen.getByText(name).closest("tr");
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

describe("IssuesTab", () => {
  it("explains each problem in a sentence", () => {
    renderTab([DROPPED, GAP, UNFLAGGED]);

    expect(screen.getByText("Issues (3)")).toBeTruthy();
    expect(
      within(rowOf("Sodium")).getByText(
        "was live but is missing from the latest published pack.",
      ),
    ).toBeTruthy();
    expect(
      within(rowOf("Flywheel")).getByText("Create, Steam 'n' Rails"),
    ).toBeTruthy();
    expect(
      within(rowOf("Flywheel")).getByText(/but is ruled out in this workshop/),
    ).toBeTruthy();
    expect(screen.getByText("Showing 3 issues")).toBeTruthy();
  });

  it("links a mod to its curseforge page when it has one", () => {
    renderTab([DROPPED]);

    expect(
      screen
        .getByRole("link", { name: "Open Sodium on CurseForge" })
        .getAttribute("href"),
    ).toBe(DROPPED.websiteUrl);
  });

  it("opens the mod behind an issue", async () => {
    const { user, onView } = renderTab([GAP]);

    await user.click(
      within(rowOf("Flywheel")).getByRole("button", { name: "View Mod" }),
    );

    expect(onView).toHaveBeenCalledWith(5);
  });

  it("flags the environment of an unflagged mod", async () => {
    const { user, onSetEnvironment } = renderTab([UNFLAGGED]);

    await user.click(within(rowOf("Jade")).getByText("Not specified"));
    await user.click(await screen.findByRole("menuitem", { name: /^Client$/ }));

    expect(onSetEnvironment).toHaveBeenCalledWith(3, "client");
  });

  it("removes a dropped mod from the pack after confirming", async () => {
    const { user, backend, onResolved } = renderTab([DROPPED], {
      "admin.workshops.removeDroppedMember": undefined,
    });

    await user.click(
      within(rowOf("Sodium")).getByRole("button", { name: "Remove from Pack" }),
    );
    const confirm = await screen.findByRole("alertdialog", {
      name: "Remove Sodium from the pack?",
    });
    expect(
      within(confirm).getByText(/Its suggestion is ruled out/),
    ).toBeTruthy();
    await user.click(within(confirm).getByRole("button", { name: "Remove" }));

    expect(await screen.findByText("Removed from the pack")).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.removeDroppedMember")).toEqual([
      { workshopId: 7, modpackModId: 40 },
    ]);
    expect(onResolved).toHaveBeenCalled();
  });

  it("refreshes the issues even when the removal fails", async () => {
    const { user, onResolved } = renderTab([DROPPED], {
      "admin.workshops.removeDroppedMember": fails(
        "CONFLICT",
        "Already removed",
      ),
    });

    await user.click(
      within(rowOf("Sodium")).getByRole("button", { name: "Remove from Pack" }),
    );
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Remove",
      }),
    );

    expect(await screen.findByText("Already removed")).toBeTruthy();
    expect(onResolved).toHaveBeenCalled();
  });

  it("says when nothing needs attention", () => {
    renderTab([]);

    expect(screen.getByText("Nothing needs attention")).toBeTruthy();
  });

  it("offers a retry when the issues could not be loaded", async () => {
    const { user, onRetry } = renderTab([], {}, "Attention check failed");

    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(onRetry).toHaveBeenCalled();
  });
});
