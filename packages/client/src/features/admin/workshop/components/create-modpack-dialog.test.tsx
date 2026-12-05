import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { CreateModpackDialog } from "@/features/admin/workshop/components/create-modpack-dialog";
import { ADMIN, renderWith } from "@/test/render";

const CREATED: RouterOutput["admin"]["modpacks"]["create"] = {
  id: 3,
  name: "Season 3",
  description: null,
  curseforgeProjectId: null,
  shipsServerPack: false,
  serverId: null,
  titleImageUrl: null,
  iconUrl: null,
  createdBy: ADMIN.discordId,
  createdAt: "2026-11-28T10:00:00.000Z",
  updatedAt: "2026-11-28T10:00:00.000Z",
};

function renderDialog(onOpenChange = vi.fn()) {
  const rendered = renderWith(
    <CreateModpackDialog open onOpenChange={onOpenChange} />,
    { user: ADMIN, answers: { "admin.modpacks.create": CREATED } },
  );
  return { ...rendered, onOpenChange };
}

describe("CreateModpackDialog", () => {
  it("needs a name before it can create", () => {
    renderDialog();

    expect(screen.getByRole("button", { name: "Create" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("creates the modpack with trimmed fields and closes", async () => {
    const { user, backend, onOpenChange } = renderDialog();

    await user.type(screen.getByLabelText("Name"), "  Season 3 ");
    await user.type(screen.getByLabelText("Description"), "   ");
    await user.type(
      screen.getByLabelText("Published Modpack Project ID (Optional)"),
      "925200",
    );
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText('Modpack "Season 3" created')).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.create")).toEqual([
      { name: "Season 3", curseforgeProjectId: 925200 },
    ]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("refuses a project id that is not a positive number", async () => {
    const { user, backend } = renderDialog();

    await user.type(screen.getByLabelText("Name"), "Season 3");
    await user.type(
      screen.getByLabelText("Published Modpack Project ID (Optional)"),
      "-3",
    );
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(
      await screen.findByText(
        "Published modpack project ID must be a positive number",
      ),
    ).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });
});
