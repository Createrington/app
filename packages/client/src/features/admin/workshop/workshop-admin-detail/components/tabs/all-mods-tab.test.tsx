import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AllModsTab } from "@/features/admin/workshop/workshop-admin-detail/components/tabs/all-mods-tab";
import type { AdminWorkshopMod } from "@/features/admin/workshop/workshop-admin-detail/types";
import { ADMIN, renderWith } from "@/test/render";

const STAMP = "2026-11-01T12:00:00.000Z";

function mod(
  id: number,
  name: string,
  extra: Partial<AdminWorkshopMod> = {},
  categories: { name: string }[] = [],
): AdminWorkshopMod {
  return {
    id,
    workshopId: 7,
    curseforgeProjectId: 100 + id,
    submittedBy: "100000000000000001",
    status: "pending",
    note: null,
    reviewedBy: null,
    reviewedAt: null,
    rejectReason: null,
    rejectNote: null,
    fileId: null,
    fileName: null,
    fileReleaseType: null,
    fileChosen: false,
    required: false,
    discordThreadId: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    project: {
      id: 100 + id,
      classId: 6,
      name,
      slug: name.toLowerCase().replace(/\s+/g, "-"),
      summary: null,
      thumbnailUrl: null,
      websiteUrl: null,
      primaryAuthor: null,
      downloadCount: 1000,
      dateReleased: STAMP,
      allowModDistribution: true,
      categories,
      environment: "both",
      environmentSource: "manual",
    },
    upvoteCount: 0,
    submitterName: "Steve",
    submitterUuid: null,
    discordThreadUrl: null,
    dependencies: [],
    liveInVersion: null,
    ...extra,
  };
}

const MODS = [
  mod(1, "Sodium", {}, [{ name: "Performance" }]),
  mod(2, "Create", { status: "in_pack" }, [{ name: "Technology" }]),
  mod(3, "Iris", { status: "testing" }, [{ name: "Performance" }]),
];

function renderTab(mods: AdminWorkshopMod[], search = "") {
  const props = {
    onRetry: vi.fn(),
    onSearchChange: vi.fn(),
    onView: vi.fn(),
    onSetEnvironment: vi.fn(),
    onReview: vi.fn(),
    onReject: vi.fn(),
  };
  const rendered = renderWith(
    <AllModsTab
      mods={mods}
      isLoading={false}
      error={null}
      search={search}
      busyModId={null}
      envDisplay={new Map()}
      {...props}
    />,
    { user: ADMIN },
  );
  return { ...rendered, ...props };
}

function rowOf(name: string) {
  const row = screen.getByText(name).closest("tr");
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

describe("AllModsTab", () => {
  it("lists every mod with the stage it is in", () => {
    renderTab(MODS);

    expect(screen.getByText("All Mods (3)")).toBeTruthy();
    expect(within(rowOf("Sodium")).getByText("In review")).toBeTruthy();
    expect(within(rowOf("Create")).getByText("In pack")).toBeTruthy();
    expect(within(rowOf("Iris")).getByText("In testing")).toBeTruthy();
  });

  it("filters by the categories the mods carry", async () => {
    const { user } = renderTab(MODS);

    const trigger = screen
      .getAllByRole("combobox")
      .find((combobox) => combobox.textContent === "All categories");
    if (!trigger) throw new Error("No category filter");
    await user.click(trigger);
    expect(
      (await screen.findAllByRole("option")).map(
        (option) => option.textContent,
      ),
    ).toEqual(["All categories", "Performance", "Technology"]);
    await user.click(screen.getByRole("option", { name: "Technology" }));

    expect(await screen.findByText("All Mods (1 of 3)")).toBeTruthy();
    expect(rowOf("Create")).toBeTruthy();
  });

  it("says when no suggestion exists yet", () => {
    renderTab([]);

    expect(screen.getByText("No suggestions yet")).toBeTruthy();
  });

  it("says when the filters hide every mod", () => {
    renderTab(MODS, "zzz");

    expect(screen.getByText("No mods match your filters")).toBeTruthy();
  });

  it("keeps the review actions in the row menu", async () => {
    const { user, onReview } = renderTab(MODS);

    await user.click(
      within(rowOf("Sodium")).getByRole("button", { name: "More actions" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Approve" }));

    expect(onReview).toHaveBeenCalledWith(1, "approve");
  });

  it("changes the environment of a mod from its badge", async () => {
    const { user, onSetEnvironment } = renderTab(MODS);

    await user.click(within(rowOf("Sodium")).getByText("Client & Server"));
    await user.click(await screen.findByRole("menuitem", { name: /^Server/ }));

    expect(onSetEnvironment).toHaveBeenCalledWith(101, "server");
  });
});
