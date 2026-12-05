import { Route, Routes } from "react-router";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { CreatePackDialog } from "@/features/admin/structure-packs/components/create-pack-dialog";
import { ADMIN, renderWith } from "@/test/render";

const CREATED: RouterOutput["admin"]["structurePacks"]["create"] = {
  id: 7,
  name: "Medieval",
  description: null,
  enabled: true,
  isActive: false,
  lastActivatedAt: null,
  installedFiles: null,
  deletedAt: null,
  createdAt: "2026-11-28T10:00:00.000Z",
  updatedAt: "2026-11-28T10:00:00.000Z",
};

function Pages() {
  return (
    <Routes>
      <Route
        path="/admin/tools/structure-packs"
        element={<CreatePackDialog open onClose={vi.fn()} />}
      />
      <Route
        path="/admin/tools/structure-packs/:id"
        element={<p>Pack page</p>}
      />
    </Routes>
  );
}

describe("CreatePackDialog", () => {
  it("needs a name before it can create", () => {
    renderWith(<Pages />, {
      user: ADMIN,
      path: "/admin/tools/structure-packs",
    });

    expect(screen.getByRole("button", { name: "Create" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("creates the pack without an empty description and opens it", async () => {
    const { user, backend } = renderWith(<Pages />, {
      user: ADMIN,
      path: "/admin/tools/structure-packs",
      answers: { "admin.structurePacks.create": CREATED },
    });

    await user.type(screen.getByLabelText("Name"), "Medieval");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText("Pack page")).toBeTruthy();
    expect(screen.getByText("Structure pack created")).toBeTruthy();
    expect(backend.inputsOf("admin.structurePacks.create")).toEqual([
      { name: "Medieval" },
    ]);
  });

  it("sends the description when one is given", async () => {
    const { user, backend } = renderWith(<Pages />, {
      user: ADMIN,
      path: "/admin/tools/structure-packs",
      answers: { "admin.structurePacks.create": CREATED },
    });

    await user.type(screen.getByLabelText("Name"), "Medieval");
    await user.type(
      screen.getByLabelText("Description (optional)"),
      "Castles and towers",
    );
    await user.click(screen.getByRole("button", { name: "Create" }));

    await screen.findByText("Pack page");
    expect(backend.inputsOf("admin.structurePacks.create")).toEqual([
      { name: "Medieval", description: "Castles and towers" },
    ]);
  });
});
