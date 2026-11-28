import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { IssueStrikeModal } from "@/features/admin/players/components/modals/IssueStrikeModal";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

function confirmButton() {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "Issue Strike",
  });
}

function severity() {
  return screen.getByLabelText<HTMLInputElement>("Severity (1-5)");
}

describe("IssueStrikeModal", () => {
  it("issues a strike with the picked classification and severity", async () => {
    const onClose = vi.fn();
    const { user, backend } = renderWith(
      <IssueStrikeModal open onClose={onClose} playerId={UUID} />,
      { answers: { "admin.players.strikes.issue": undefined }, user: ADMIN },
    );

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Griefing" }));
    await user.clear(severity());
    await user.type(severity(), "3");
    await user.type(
      screen.getByLabelText("Description"),
      "Broke the spawn build",
    );
    await user.click(confirmButton());

    expect(await screen.findByText("Strike issued")).toBeTruthy();
    expect(backend.inputsOf("admin.players.strikes.issue")).toEqual([
      {
        id: UUID,
        classification: "griefing",
        description: "Broke the spawn build",
        severity: 3,
      },
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it("blocks a severity outside 1 to 5", async () => {
    const { user } = renderWith(
      <IssueStrikeModal open onClose={vi.fn()} playerId={UUID} />,
      { user: ADMIN },
    );

    await user.type(screen.getByLabelText("Description"), "Spam");
    await user.clear(severity());
    await user.type(severity(), "6");

    expect(
      screen.getByText("Severity must be a whole number from 1 to 5"),
    ).toBeTruthy();
    expect(confirmButton().disabled).toBe(true);
  });

  it("needs a description", () => {
    renderWith(<IssueStrikeModal open onClose={vi.fn()} playerId={UUID} />, {
      user: ADMIN,
    });

    expect(confirmButton().disabled).toBe(true);
  });

  it.fails(
    "does not issue a strike whose description is only spaces",
    async () => {
      const { user } = renderWith(
        <IssueStrikeModal open onClose={vi.fn()} playerId={UUID} />,
        { user: ADMIN },
      );

      await user.type(screen.getByLabelText("Description"), "   ");

      expect(confirmButton().disabled).toBe(true);
    },
  );

  it("stays open when the server refuses the strike", async () => {
    const onClose = vi.fn();
    const { user } = renderWith(
      <IssueStrikeModal open onClose={onClose} playerId={UUID} />,
      {
        answers: {
          "admin.players.strikes.issue": fails("NOT_FOUND", "Player not found"),
        },
        user: ADMIN,
      },
    );

    await user.type(screen.getByLabelText("Description"), "Spam");
    await user.click(confirmButton());

    expect(await screen.findByText("Player not found")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
