import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StageTab } from "@/features/admin/workshop/workshop-admin-detail/components/tabs/StageTab";
import type { StageId } from "@/features/admin/workshop/workshop-admin-detail/tabs";
import type { AdminWorkshopMod } from "@/features/admin/workshop/workshop-admin-detail/types";
import { ADMIN, renderWith } from "@/test/render";

const STAMP = "2026-11-01T12:00:00.000Z";

function mod(
  id: number,
  name: string,
  extra: Partial<AdminWorkshopMod> = {},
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
      categories: [],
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

function renderTab(
  stage: StageId,
  mods: AdminWorkshopMod[],
  extra: { search?: string; error?: string | null } = {},
) {
  const props = {
    onRetry: vi.fn(),
    onSearchChange: vi.fn(),
    onView: vi.fn(),
    onSetEnvironment: vi.fn(),
    onReview: vi.fn(),
    onReject: vi.fn(),
  };
  const rendered = renderWith(
    <StageTab
      stage={stage}
      mods={mods}
      isLoading={false}
      error={extra.error ?? null}
      search={extra.search ?? ""}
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

describe("StageTab", () => {
  it("lists the suggestions waiting for review with their note", () => {
    renderTab("review", [
      mod(1, "Sodium", { note: "Big FPS gains", upvoteCount: 4 }),
      mod(2, "Iris"),
    ]);

    expect(screen.getByText("In Review (2)")).toBeTruthy();
    const sodium = rowOf("Sodium");
    expect(within(sodium).getByText("Big FPS gains")).toBeTruthy();
    expect(within(sodium).getByText("4")).toBeTruthy();
  });

  it("says what an empty stage is for", () => {
    renderTab("next-update", []);

    expect(screen.getByText("Nothing staged for the next update")).toBeTruthy();
  });

  it("narrows to the mods matching the search by name or player", () => {
    renderTab(
      "review",
      [mod(1, "Sodium"), mod(2, "Iris", { submitterName: "Alex" })],
      { search: "alex" },
    );

    expect(screen.getByText("In Review (1 of 2)")).toBeTruthy();
    expect(rowOf("Iris")).toBeTruthy();
  });

  it("says when nothing matches the search", () => {
    renderTab("review", [mod(1, "Sodium")], { search: "zzz" });

    expect(screen.getByText("No mods match your search")).toBeTruthy();
  });

  it("opens a mod when its row is clicked", async () => {
    const { user, onView } = renderTab("review", [mod(1, "Sodium")]);

    await user.click(screen.getByText("Sodium"));

    expect(onView).toHaveBeenCalledWith(1);
  });

  it("approves and rejects from the row", async () => {
    const { user, onReview, onReject } = renderTab("review", [
      mod(1, "Sodium"),
    ]);

    await user.click(
      within(rowOf("Sodium")).getByRole("button", { name: "Approve" }),
    );
    await user.click(
      within(rowOf("Sodium")).getByRole("button", { name: "Reject" }),
    );

    expect(onReview).toHaveBeenCalledWith(1, "approve");
    expect(onReject).toHaveBeenCalledWith({ workshopModId: 1, name: "Sodium" });
  });

  it("shows why a ruled out mod was rejected", () => {
    renderTab("ruled-out", [
      mod(1, "Optifine", {
        status: "rejected",
        rejectReason: "incompatible",
        rejectNote: "Breaks shaders",
      }),
    ]);

    const row = rowOf("Optifine");
    expect(within(row).getByText("Incompatible")).toBeTruthy();
    expect(within(row).getByText("Breaks shaders")).toBeTruthy();
  });

  it("shows the chosen file of a staged mod", () => {
    renderTab("next-update", [
      mod(1, "Sodium", { status: "next_update", fileName: "sodium-0.6.jar" }),
    ]);

    expect(within(rowOf("Sodium")).getByText("sodium-0.6.jar")).toBeTruthy();
  });

  it("pages through more than ten mods", async () => {
    const mods = Array.from({ length: 12 }, (_, index) =>
      mod(index + 1, `Mod ${String(index + 1).padStart(2, "0")}`),
    );
    const { user } = renderTab("review", mods);

    expect(screen.getByText("Mod 10")).toBeTruthy();
    await user.click(screen.getByRole("link", { name: "Go to next page" }));

    expect(await screen.findByText("Mod 12")).toBeTruthy();
  });

  it("offers a retry when the mods could not be loaded", async () => {
    const { user, onRetry } = renderTab("review", [], {
      error: "Workshop unavailable",
    });

    expect(screen.getByText("Workshop unavailable")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(onRetry).toHaveBeenCalled();
  });
});
