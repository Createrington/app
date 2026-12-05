import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { DemoteDialog } from "@/features/admin/owner/components/demote-dialog";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Admins = RouterOutput["owner"]["admins"];

const TARGET = { discordId: "100000000000000002", minecraftUsername: "Alex" };

const PREVIEW: Admins["previewDemote"] = {
  inDb: true,
  hasDiscordRole: false,
  activeSessions: 0,
  serverCount: 2,
  minecraftUsername: "Alex",
};

function renderDialog(answers: Record<string, unknown>) {
  const onSuccess = vi.fn();
  const rendered = renderWith(
    <DemoteDialog admin={TARGET} onClose={vi.fn()} onSuccess={onSuccess} />,
    { answers, user: ADMIN },
  );
  return { ...rendered, onSuccess };
}

function demoteButton() {
  return within(screen.getByRole("dialog")).getByRole("button", {
    name: "Demote",
  });
}

describe("DemoteDialog", () => {
  it("previews what the demotion will touch", async () => {
    const { backend } = renderDialog({
      "owner.admins.previewDemote": PREVIEW,
    });

    expect(screen.getByRole("dialog", { name: "Demote Alex" })).toBeTruthy();
    expect(await screen.findByText("Remove DB admin entry")).toBeTruthy();
    expect(screen.getByText("2 servers")).toBeTruthy();
    expect(screen.getByText("0 sessions")).toBeTruthy();
    expect(backend.inputsOf("owner.admins.previewDemote")).toEqual([
      { discordId: TARGET.discordId },
    ]);
  });

  it("says when the preview could not be loaded", async () => {
    renderDialog({
      "owner.admins.previewDemote": fails("INTERNAL_SERVER_ERROR"),
    });

    expect(await screen.findByText("Failed to load preview.")).toBeTruthy();
  });

  it("demotes with the trimmed reason", async () => {
    const result: Admins["demote"] = {
      removedFromDb: true,
      discordRoleRemoved: false,
      rconResults: [],
      minecraftUsername: "Alex",
    };
    const { user, backend, onSuccess } = renderDialog({
      "owner.admins.previewDemote": PREVIEW,
      "owner.admins.demote": result,
    });

    await screen.findByText("Remove DB admin entry");
    await user.type(
      screen.getByLabelText("Reason (optional)"),
      " stepped down ",
    );
    await user.click(demoteButton());

    await vi.waitFor(() => expect(onSuccess).toHaveBeenCalledWith(result));
    expect(backend.inputsOf("owner.admins.demote")).toEqual([
      { discordId: TARGET.discordId, reason: "stepped down" },
    ]);
  });

  it("shows the error when the demotion fails", async () => {
    const { user, onSuccess } = renderDialog({
      "owner.admins.previewDemote": PREVIEW,
      "owner.admins.demote": fails("NOT_FOUND", "Not an admin"),
    });

    await screen.findByText("Remove DB admin entry");
    await user.click(demoteButton());

    expect(await screen.findByText("Not an admin")).toBeTruthy();
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
