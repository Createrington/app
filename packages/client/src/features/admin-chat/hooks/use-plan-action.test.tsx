import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { usePlanAction } from "@/features/admin-chat/hooks/use-plan-action";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails } from "@/test/backend";
import { ADMIN, renderHookWith } from "@/test/render";

type PlanItem = RouterOutput["admin"]["planning"]["items"]["get"];

const ALEX = {
  discordId: ADMIN.discordId,
  username: "alex",
  minecraftUsername: "Alex",
  minecraftUuid: null,
};

const STORED_PLAN: PlanItem = {
  item: {
    id: 12,
    title: "Rework the economy",
    body: null,
    categories: ["modpack"],
    subcategoryIds: [],
    status: "draft",
    revision: 4,
    sourceUrl: null,
    createdAt: "2026-11-20T10:00:00.000Z",
    updatedAt: "2026-11-21T10:00:00.000Z",
    createdBy: ALEX,
    updatedBy: ALEX,
    assignees: [],
  },
  comments: [],
  revisions: [],
};

function renderPlanAction(answers: Record<string, unknown>) {
  return renderHookWith(() => usePlanAction(), { user: ADMIN, answers });
}

describe("usePlanAction", () => {
  it("creates a new plan with no body and no subcategories when the assistant gave none", async () => {
    const { result, backend } = renderPlanAction({
      "admin.planning.items.create": { id: 42 },
    });

    let id = 0;
    await act(async () => {
      id = await result.current.apply({
        type: "plan_create",
        title: "Rework the economy",
        categories: ["modpack", "website"],
      });
    });

    expect(id).toBe(42);
    expect(backend.inputsOf("admin.planning.items.create")).toEqual([
      {
        title: "Rework the economy",
        body: null,
        categories: ["modpack", "website"],
        subcategoryIds: [],
      } satisfies RouterInput["admin"]["planning"]["items"]["create"],
    ]);
  });

  it("edits a plan against its latest revision", async () => {
    const { result, backend } = renderPlanAction({
      "admin.planning.items.get": STORED_PLAN,
      "admin.planning.items.update": { id: 12, revision: 5 },
    });

    let id = 0;
    await act(async () => {
      id = await result.current.apply({
        type: "plan_update",
        id: 12,
        status: "open",
      });
    });

    expect(id).toBe(12);
    expect(backend.inputsOf("admin.planning.items.get")).toEqual([{ id: 12 }]);
    expect(backend.inputsOf("admin.planning.items.update")).toEqual([
      {
        id: 12,
        revision: 4,
        status: "open",
      } satisfies RouterInput["admin"]["planning"]["items"]["update"],
    ]);
  });

  it("does not save an edit to a plan that no longer exists", async () => {
    const { result, backend } = renderPlanAction({
      "admin.planning.items.get": fails("NOT_FOUND", "Planning item not found"),
    });

    await act(async () => {
      await expect(
        result.current.apply({ type: "plan_update", id: 12, status: "open" }),
      ).rejects.toThrow("Planning item not found");
    });

    expect(backend.routes()).not.toContain("admin.planning.items.update");
  });
});
