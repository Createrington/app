import { describe, expect, it, vi } from "vitest";
import { modReviewActions } from "@/features/admin/workshop/workshop-admin-detail/actions";
import type { AdminWorkshopMod } from "@/features/admin/workshop/workshop-admin-detail/types";

const STAMP = "2026-11-01T12:00:00.000Z";

function mod(extra: Partial<AdminWorkshopMod> = {}): AdminWorkshopMod {
  return {
    id: 1,
    workshopId: 7,
    curseforgeProjectId: 101,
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
      id: 101,
      classId: 6,
      name: "Create",
      slug: "create",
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

function handlers() {
  return { onReview: vi.fn(), onReject: vi.fn() };
}

function labels(target: AdminWorkshopMod) {
  return modReviewActions(target, handlers()).map((action) => action.label);
}

describe("modReviewActions", () => {
  it("lets a suggestion in review be approved or rejected", () => {
    const review = handlers();
    const [approve, reject] = modReviewActions(mod(), review);

    approve.onClick();
    reject.onClick();

    expect([approve.label, reject.label]).toEqual(["Approve", "Reject"]);
    expect(review.onReview).toHaveBeenCalledWith(1, "approve");
    expect(review.onReject).toHaveBeenCalledWith({
      workshopModId: 1,
      name: "Create",
    });
  });

  it("moves an approved mod into testing", () => {
    const review = handlers();
    const [start] = modReviewActions(mod({ status: "approved" }), review);

    start.onClick();

    expect(start.label).toBe("Start Testing");
    expect(start.disabled).toBe(false);
    expect(review.onReview).toHaveBeenCalledWith(1, "start_testing");
  });

  it("blocks testing while a required dependency is ruled out", () => {
    const [start] = modReviewActions(
      mod({
        status: "approved",
        dependencies: [
          {
            curseforgeProjectId: 200,
            relationType: 3,
            name: "Flywheel",
            slug: "flywheel",
            thumbnailUrl: null,
            coverage: "rejected",
            requiredByCount: 1,
          },
        ],
      }),
      handlers(),
    );

    expect(start.label).toBe("Dependencies ruled out");
    expect(start.disabled).toBe(true);
  });

  it("only passes a tested mod on once its environment is known", () => {
    const testing = mod({
      status: "testing",
      project: { ...mod().project, environment: "unspecified" },
    });

    const [blocked] = modReviewActions(testing, handlers());
    const [ready] = modReviewActions(
      testing,
      handlers(),
      new Map([[101, "server"]]),
    );

    expect(blocked.label).toBe("Environment not specified");
    expect(blocked.disabled).toBe(true);
    expect(ready.label).toBe("Approve for Next Update");
    expect(ready.disabled).toBe(false);
  });

  it("can send testing and staged mods back a stage", () => {
    expect(labels(mod({ status: "testing" }))).toEqual([
      "Approve for Next Update",
      "Send Back a Stage",
      "Reject",
    ]);
    expect(labels(mod({ status: "next_update" }))).toEqual([
      "Send Back a Stage",
      "Reject",
    ]);
  });

  it("offers to edit the reason of a ruled out mod", () => {
    const review = handlers();
    const actions = modReviewActions(
      mod({
        status: "rejected",
        rejectReason: "incompatible",
        rejectNote: "Crashes with Sodium",
      }),
      review,
    );

    actions[1].onClick();

    expect(actions.map((action) => action.label)).toEqual([
      "Approve",
      "Edit Reason",
    ]);
    expect(review.onReject).toHaveBeenCalledWith({
      workshopModId: 1,
      name: "Create",
      reason: "incompatible",
      note: "Crashes with Sodium",
    });
  });

  it("offers nothing for a mod already live in the pack", () => {
    expect(labels(mod({ status: "in_pack" }))).toEqual([]);
  });
});
