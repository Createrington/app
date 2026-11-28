import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { IssueBanModal } from "@/features/admin/players/components/modals/IssueBanModal";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

function renderModal(answers: Record<string, unknown> = {}) {
  const onClose = vi.fn();
  const rendered = renderWith(
    <IssueBanModal
      open
      onClose={onClose}
      playerId={UUID}
      playerUsername="Steve"
    />,
    { answers, user: ADMIN },
  );
  return { ...rendered, onClose };
}

function issueButton() {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Issue Ban" });
}

describe("IssueBanModal", () => {
  it("bans for the picked number of days", async () => {
    const { user, backend, onClose } = renderModal({
      "admin.players.bans.issueTemporary": undefined,
    });

    expect(issueButton().disabled).toBe(true);
    await user.click(screen.getByRole("combobox", { name: "Duration (Days)" }));
    await user.click(await screen.findByRole("option", { name: "14 Days" }));
    await user.type(screen.getByLabelText("Reason"), " x-ray ");
    await user.click(issueButton());

    expect(await screen.findByText("Player banned for 14 days")).toBeTruthy();
    expect(backend.inputsOf("admin.players.bans.issueTemporary")).toEqual([
      { id: UUID, reason: "x-ray", durationDays: 14 },
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it("asks for the typed phrase before a permanent ban", async () => {
    const { user, backend, onClose } = renderModal({
      "admin.players.bans.issuePermanent": undefined,
    });

    await user.click(screen.getByRole("combobox", { name: "Ban Type" }));
    await user.click(
      await screen.findByRole("option", { name: "Permanent (Deletes Player)" }),
    );
    expect(screen.getByText("Warning: Permanent Ban")).toBeTruthy();
    expect(
      screen.queryByRole("combobox", { name: "Duration (Days)" }),
    ).toBeNull();
    await user.type(screen.getByLabelText("Reason"), "Duping");
    await user.click(issueButton());

    expect(backend.inputsOf("admin.players.bans.issuePermanent")).toEqual([]);
    const confirm = screen.getByRole<HTMLButtonElement>("button", {
      name: "Confirm Permanent Ban",
    });
    expect(confirm.disabled).toBe(true);
    await user.type(screen.getByLabelText(/to confirm/), "PERMANENTLY BAN");
    await user.click(confirm);

    expect(
      await screen.findByText("Player permanently banned and deleted"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.players.bans.issuePermanent")).toEqual([
      { id: UUID, reason: "Duping" },
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it("names the failure and stays open when the ban is refused", async () => {
    const { user, onClose } = renderModal({
      "admin.players.bans.issueTemporary": fails("CONFLICT", "Already banned"),
    });

    await user.type(screen.getByLabelText("Reason"), "x-ray");
    await user.click(issueButton());

    expect(await screen.findByText("Failed to issue ban")).toBeTruthy();
    expect(screen.getByText("Already banned")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
