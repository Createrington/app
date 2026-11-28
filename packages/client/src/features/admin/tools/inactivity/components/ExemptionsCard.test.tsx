import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ExemptionsCard } from "@/features/admin/tools/inactivity/components/ExemptionsCard";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Exemptions = RouterOutput["admin"]["inactivity"]["exemptions"]["list"];
type Exemption = Exemptions["items"][number];
type CreateInput = RouterInput["admin"]["inactivity"]["exemptions"]["create"];

const EXEMPTION: Exemption = {
  playerMinecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  minecraftUsername: "Steve",
  reason: "Away on holiday",
  createdByDiscordId: ADMIN.discordId,
  createdByMinecraftUsername: "Alex",
  createdAt: "2026-11-01T10:00:00.000Z",
  lastSeen: "2026-10-01T10:00:00.000Z",
};

function pageOf(items: Exemption[]): Exemptions {
  return {
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
  };
}

function renderCard(answers: Answers = {}) {
  return renderWith(<ExemptionsCard />, {
    user: ADMIN,
    answers: {
      "admin.inactivity.exemptions.list": pageOf([EXEMPTION]),
      ...answers,
    },
  });
}

describe("ExemptionsCard", () => {
  it("lists exempt players with who added them and why", async () => {
    renderCard();

    expect(await screen.findByText("Away on holiday")).toBeTruthy();
    expect(screen.getByText("Steve")).toBeTruthy();
    expect(screen.getByText("Alex")).toBeTruthy();
  });

  it("says when nobody is exempt", async () => {
    renderCard({ "admin.inactivity.exemptions.list": pageOf([]) });

    expect(await screen.findByText("No exempt players")).toBeTruthy();
  });

  it("says when the search finds no exempt player", async () => {
    const { user } = renderCard({
      "admin.inactivity.exemptions.list": pageOf([]),
    });
    await screen.findByText("No exempt players");

    await user.type(
      screen.getByPlaceholderText("Search by Minecraft username..."),
      "zz",
    );

    expect(
      await screen.findByText("No exempt players match your search"),
    ).toBeTruthy();
  });

  it("adds an exemption with a trimmed name and reason and clears the form", async () => {
    const { user, backend } = renderCard({
      "admin.inactivity.exemptions.create": {
        minecraftUsername: "Steve",
        resolvedWarnings: 1,
      },
    });
    const player = screen.getByPlaceholderText(
      "Minecraft username, UUID, or Discord ID",
    );

    await user.type(player, "  Steve ");
    await user.type(
      screen.getByPlaceholderText("Reason (optional)"),
      " Exams ",
    );
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(
      await screen.findByText("Steve exempted, 1 active warning(s) resolved"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.inactivity.exemptions.create")).toEqual([
      { player: "Steve", reason: "Exams" },
    ] satisfies CreateInput[]);
    expect(player).toHaveProperty("value", "");
  });

  it("sends no reason when the reason is blank", async () => {
    const { user, backend } = renderCard({
      "admin.inactivity.exemptions.create": {
        minecraftUsername: "Steve",
        resolvedWarnings: 0,
      },
    });

    await user.type(
      screen.getByPlaceholderText("Minecraft username, UUID, or Discord ID"),
      "Steve",
    );
    await user.type(screen.getByPlaceholderText("Reason (optional)"), "   ");
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Steve exempted")).toBeTruthy();
    expect(backend.inputsOf("admin.inactivity.exemptions.create")).toEqual([
      { player: "Steve" },
    ]);
  });

  it("keeps the form when the player is already exempt", async () => {
    const { user } = renderCard({
      "admin.inactivity.exemptions.create": fails(
        "CONFLICT",
        "Steve is already exempt",
      ),
    });
    const player = screen.getByPlaceholderText(
      "Minecraft username, UUID, or Discord ID",
    );

    await user.type(player, "Steve");
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Steve is already exempt")).toBeTruthy();
    expect(player).toHaveProperty("value", "Steve");
  });

  it("removes an exemption after confirming", async () => {
    const { user, backend } = renderCard({
      "admin.inactivity.exemptions.delete": undefined,
    });
    await screen.findByText("Away on holiday");

    await user.click(screen.getByRole("button", { name: "Remove exemption" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Remove Inactivity Exemption",
    });
    await user.click(within(dialog).getByRole("button", { name: "Remove" }));

    expect(await screen.findByText("Exemption removed")).toBeTruthy();
    await waitFor(() =>
      expect(backend.inputsOf("admin.inactivity.exemptions.delete")).toEqual([
        { minecraftUuid: EXEMPTION.playerMinecraftUuid },
      ] satisfies RouterInput["admin"]["inactivity"]["exemptions"]["delete"][]),
    );
  });
});
