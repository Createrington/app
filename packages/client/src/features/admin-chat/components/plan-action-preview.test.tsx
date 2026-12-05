import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlanActionPreview } from "@/features/admin-chat/components/plan-action-preview";
import { renderWith } from "@/test/render";

describe("PlanActionPreview", () => {
  it("shows a new plan as a draft with its categories and a plain preview of the body", () => {
    renderWith(
      <PlanActionPreview
        action={{
          type: "plan_create",
          title: "Rework the economy",
          body: "## Why\nMoney has **no** use.",
          categories: ["modpack", "website"],
        }}
      />,
    );

    expect(screen.getByText("Rework the economy")).toBeTruthy();
    expect(screen.getByText("Draft · Modpack, Website")).toBeTruthy();
    expect(screen.getByText("Why Money has no use.")).toBeTruthy();
  });

  it("shows only what an edit changes", () => {
    renderWith(
      <PlanActionPreview
        action={{ type: "plan_update", id: 12, status: "approved" }}
      />,
    );

    expect(screen.getByText("Status: Approved")).toBeTruthy();
  });
});
