import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { ActiveSlots } from "@/features/workshop/workshop-suggest/components/active-slots";
import { fails } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

type Suggestion = RouterOutput["user"]["workshops"]["mySuggestions"][number];

const WORKSHOP = { id: 7, maxModsPerUser: 3 };

function suggestion(
  id: number,
  name: string,
  status: Suggestion["status"] = "pending",
  note: string | null = null,
): Suggestion {
  return {
    id,
    status,
    note,
    createdAt: "2026-11-01T12:00:00.000Z",
    updatedAt: "2026-11-01T12:00:00.000Z",
    required: false,
    project: {
      id: id + 1000,
      name,
      slug: name.toLowerCase(),
      categories: {},
      summary: null,
      environment: "both",
      thumbnailUrl: null,
      classId: 6,
      websiteUrl: null,
      primaryAuthor: null,
      downloadCount: 0,
      dateReleased: null,
      allowModDistribution: null,
      environmentSource: null,
    },
    fileName: null,
    curseforgeProjectId: id + 1000,
    rejectNote: null,
    fileId: null,
    fileReleaseType: null,
    liveInVersion: null,
    workshopId: WORKSHOP.id,
    rejectReason: null,
    fileChosen: false,
    upvoteCount: 0,
    submitterName: "Steve",
    submitterUuid: PLAYER.minecraftUuid,
    discordThreadUrl: null,
    dependencies: [],
    submittedByMe: true,
  };
}

const SUGGESTIONS = [
  suggestion(1, "Create", "pending", "Trains and contraptions"),
  suggestion(2, "Farmers Delight", "approved"),
  suggestion(3, "Supplementaries", "rejected"),
];

describe("ActiveSlots", () => {
  it("counts only suggestions still in review against the slots", () => {
    renderWith(
      <ActiveSlots workshop={WORKSHOP} suggestions={SUGGESTIONS} isOpen />,
      { user: PLAYER },
    );

    expect(screen.getByText("1 / 3")).toBeTruthy();
    expect(screen.getByText("Create")).toBeTruthy();
    expect(screen.getByText("“Trains and contraptions”")).toBeTruthy();
    expect(screen.queryByText("Farmers Delight")).toBeNull();
    expect(screen.getAllByText("Empty slot")).toHaveLength(2);
  });

  it("shows no empty slot when more are in review than the limit", () => {
    renderWith(
      <ActiveSlots
        workshop={{ id: 7, maxModsPerUser: 1 }}
        suggestions={[suggestion(1, "Create"), suggestion(2, "Quark")]}
        isOpen
      />,
      { user: PLAYER },
    );

    expect(screen.getByText("2 / 1")).toBeTruthy();
    expect(screen.queryAllByText("Empty slot")).toHaveLength(0);
  });

  it("offers no removal once the workshop is closed", () => {
    renderWith(
      <ActiveSlots
        workshop={WORKSHOP}
        suggestions={SUGGESTIONS}
        isOpen={false}
      />,
      { user: PLAYER },
    );

    expect(screen.getByText("Create")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Remove suggestion" }),
    ).toBeNull();
  });

  it("removes a suggestion after the player confirms", async () => {
    const { user, backend } = renderWith(
      <ActiveSlots workshop={WORKSHOP} suggestions={SUGGESTIONS} isOpen />,
      {
        user: PLAYER,
        answers: { "user.workshops.removeSuggestion": undefined },
      },
    );

    await user.click(screen.getByRole("button", { name: "Remove suggestion" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain(
      "“Create” will be removed from review",
    );
    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(await screen.findByText("Suggestion removed")).toBeTruthy();
    expect(backend.inputsOf("user.workshops.removeSuggestion")).toEqual([
      { workshopModId: 1 },
    ]);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("sends nothing when the player cancels", async () => {
    const { user, backend } = renderWith(
      <ActiveSlots workshop={WORKSHOP} suggestions={SUGGESTIONS} isOpen />,
      { user: PLAYER },
    );

    await user.click(screen.getByRole("button", { name: "Remove suggestion" }));
    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(backend.routes()).toEqual([]);
  });

  it("shows the server's reason when the removal fails", async () => {
    const { user } = renderWith(
      <ActiveSlots workshop={WORKSHOP} suggestions={SUGGESTIONS} isOpen />,
      {
        user: PLAYER,
        answers: {
          "user.workshops.removeSuggestion": fails(
            "CONFLICT",
            "This suggestion was already reviewed",
          ),
        },
      },
    );

    await user.click(screen.getByRole("button", { name: "Remove suggestion" }));
    await user.click(await screen.findByRole("button", { name: "Remove" }));

    expect(
      await screen.findByText("This suggestion was already reviewed"),
    ).toBeTruthy();
  });
});
