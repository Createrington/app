import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { sessionStore } from "@/lib/storage";
import { useWorkshopReview } from "@/features/admin/workshop/workshop-admin-detail/hooks/use-workshop-review";
import type { AdminWorkshopMod } from "@/features/admin/workshop/workshop-admin-detail/types";
import { fails } from "@/test/backend";
import { ADMIN, renderHookWith } from "@/test/render";

type Reviewed = RouterOutput["admin"]["workshops"]["reviewMod"];
type ReviewInput = RouterInput["admin"]["workshops"]["reviewMod"];

const STAMP = "2026-11-01T12:00:00.000Z";

const ROW: Reviewed = {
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
};

const MOD: AdminWorkshopMod = {
  ...ROW,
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
};

function reviewed(input: ReviewInput): Reviewed {
  const status =
    input.action === "reject"
      ? "rejected"
      : input.action === "send_back"
        ? "testing"
        : "approved";
  return { ...ROW, status };
}

function setup(answers: Record<string, unknown> = {}) {
  const onChanged = vi.fn(() => Promise.resolve());
  const rendered = renderHookWith(
    () => useWorkshopReview({ workshopId: 7, mods: [MOD], onChanged }),
    {
      user: ADMIN,
      answers: { "admin.workshops.reviewMod": reviewed, ...answers },
    },
  );
  return { ...rendered, onChanged };
}

describe("useWorkshopReview", () => {
  it("asks for confirmation before reviewing", async () => {
    const { result, backend, onChanged } = setup();

    act(() => result.current.review(1, "approve"));

    expect(result.current.confirmTarget).toEqual({
      kind: "review",
      workshopModId: 1,
      name: "Create",
      status: "pending",
      action: "approve",
    });
    expect(backend.routes()).toEqual([]);

    act(() => result.current.confirm(result.current.confirmTarget!, false));

    expect(await screen.findByText("Mod approved")).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.reviewMod")).toEqual([
      { workshopModId: 1, action: "approve" },
    ]);
    expect(onChanged).toHaveBeenCalled();
  });

  it("skips the confirmation for the rest of the session once asked", async () => {
    const { result, backend } = setup();

    act(() => result.current.review(1, "approve"));
    act(() => result.current.confirm(result.current.confirmTarget!, true));
    await screen.findByText("Mod approved");
    act(() => result.current.closeConfirm());
    act(() => result.current.review(1, "start_testing"));

    await waitFor(() =>
      expect(backend.inputsOf("admin.workshops.reviewMod")).toHaveLength(2),
    );
    expect(result.current.confirmTarget).toBeNull();
    expect(sessionStore.get("workshop-admin-skip-confirms")).toBe("1");
  });

  it("remembers a skip chosen earlier in the session", async () => {
    sessionStore.set("workshop-admin-skip-confirms", "1");
    const { result, backend } = setup();

    act(() => result.current.review(1, "send_back"));

    expect(await screen.findByText("Mod sent back to testing")).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.reviewMod")).toEqual([
      { workshopModId: 1, action: "send_back" },
    ]);
  });

  it("rejects with the reason and closes the reject dialog", async () => {
    const { result, backend } = setup();

    act(() => result.current.openReject({ workshopModId: 1, name: "Create" }));
    act(() =>
      result.current.reject({
        workshopModId: 1,
        reason: "incompatible",
        note: "Crashes",
      }),
    );

    expect(await screen.findByText("Mod rejected")).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.reviewMod")).toEqual([
      {
        workshopModId: 1,
        reason: "incompatible",
        note: "Crashes",
        action: "reject",
      },
    ]);
    await waitFor(() => expect(result.current.rejectTarget).toBeNull());
  });

  it("adds a project as approved after confirming", async () => {
    const { result, backend } = setup({ "admin.workshops.addMods": [] });

    act(() => result.current.addProject(555, "Sodium"));
    expect(result.current.confirmTarget).toEqual({
      kind: "add",
      projectId: 555,
      name: "Sodium",
    });
    act(() => result.current.confirm(result.current.confirmTarget!, false));

    expect(
      await screen.findByText("Added to the workshop as approved"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.addMods")).toEqual([
      { workshopId: 7, projectIds: [555] },
    ]);
  });

  it("refreshes the lists even when a review fails", async () => {
    const { result, onChanged } = setup({
      "admin.workshops.reviewMod": fails("CONFLICT", "Already reviewed"),
    });

    act(() => result.current.review(1, "approve"));
    act(() => result.current.confirm(result.current.confirmTarget!, false));

    expect(await screen.findByText("Already reviewed")).toBeTruthy();
    expect(onChanged).toHaveBeenCalled();
  });

  it("ignores a mod it does not know", () => {
    const { result } = setup();

    act(() => result.current.review(99, "approve"));

    expect(result.current.confirmTarget).toBeNull();
  });
});
