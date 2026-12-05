import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { SuggestionHistory } from "@/features/workshop/workshop-suggest/components/suggestion-history";
import { deferred, fails } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

type HistoryItem =
  RouterOutput["user"]["workshops"]["mySuggestionHistory"][number];

function item(
  id: number,
  name: string,
  overrides: Partial<HistoryItem> = {},
): HistoryItem {
  return {
    id,
    status: "pending",
    note: null,
    createdAt: `2026-11-${String(id).padStart(2, "0")}T12:00:00.000Z`,
    updatedAt: `2026-11-${String(id).padStart(2, "0")}T12:00:00.000Z`,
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
    workshopId: 7,
    rejectReason: null,
    fileChosen: false,
    upvoteCount: 0,
    submitterName: "Steve",
    submitterUuid: PLAYER.minecraftUuid,
    discordThreadUrl: null,
    dependencies: [],
    submittedByMe: true,
    workshopName: "Autumn",
    workshopSlug: "autumn",
    ...overrides,
  };
}

function names() {
  return screen
    .getAllByText(/^Mod /)
    .map((element) => element.textContent ?? "");
}

function renderHistory(answer: unknown) {
  return renderWith(<SuggestionHistory />, {
    user: PLAYER,
    answers: { "user.workshops.mySuggestionHistory": answer },
  });
}

describe("SuggestionHistory", () => {
  it("shows a loading state until the history arrives", async () => {
    const pending = deferred<HistoryItem[]>();
    renderHistory(pending.promise);

    expect(screen.getByText("Loading suggestions...")).toBeTruthy();
    pending.resolve([item(1, "Mod A")]);
    expect(await screen.findByText("Mod A")).toBeTruthy();
  });

  it("says so when the player has never suggested anything", async () => {
    renderHistory([]);

    expect(
      await screen.findByText("You haven't suggested anything yet."),
    ).toBeTruthy();
  });

  it("shows the error when the history cannot be loaded", async () => {
    renderHistory(fails("INTERNAL_SERVER_ERROR", "History is unavailable"));

    expect(await screen.findByText("History is unavailable")).toBeTruthy();
  });

  it("lists the newest suggestion first", async () => {
    renderHistory([item(1, "Mod A"), item(3, "Mod C"), item(2, "Mod B")]);

    await screen.findByText("Mod A");
    expect(names()).toEqual(["Mod C", "Mod B", "Mod A"]);
  });

  it("sorts oldest first or by last update when asked", async () => {
    const { user } = renderHistory([
      item(1, "Mod A", { updatedAt: "2026-11-20T12:00:00.000Z" }),
      item(3, "Mod C"),
      item(2, "Mod B"),
    ]);
    await screen.findByText("Mod A");

    await user.click(screen.getAllByRole("combobox")[1]);
    await user.click(
      await screen.findByRole("option", { name: "Oldest first" }),
    );
    expect(names()).toEqual(["Mod A", "Mod B", "Mod C"]);

    await user.click(screen.getAllByRole("combobox")[1]);
    await user.click(
      await screen.findByRole("option", { name: "Last updated" }),
    );
    expect(names()).toEqual(["Mod A", "Mod C", "Mod B"]);
    expect(screen.getAllByText(/^updated /)).toHaveLength(3);
  });

  it("filters by status and says when nothing matches", async () => {
    const { user } = renderHistory([
      item(1, "Mod A"),
      item(2, "Mod B", { status: "in_pack" }),
    ]);
    await screen.findByText("Mod A");

    await user.click(screen.getAllByRole("combobox")[0]);
    await user.click(
      await screen.findByRole("option", { name: "In the pack" }),
    );
    expect(names()).toEqual(["Mod B"]);

    await user.click(screen.getAllByRole("combobox")[0]);
    await user.click(await screen.findByRole("option", { name: "Ruled out" }));
    expect(screen.getByText("No suggestions match this filter.")).toBeTruthy();
  });

  it("explains a ruled-out suggestion with its reason and note", async () => {
    renderHistory([
      item(1, "Mod A", {
        status: "rejected",
        rejectReason: "incompatible",
        rejectNote: "clashes with Create",
      }),
      item(2, "Mod B", { status: "rejected" }),
      item(3, "Mod C", { note: "Great for builders" }),
    ]);

    expect(
      await screen.findByText("Incompatible: clashes with Create"),
    ).toBeTruthy();
    expect(screen.getByText("Incompatible")).toBeTruthy();
    expect(screen.getAllByText("Ruled out")).toHaveLength(2);
    expect(screen.getByText("“Great for builders”")).toBeTruthy();
  });

  it("shows ten suggestions and reveals the rest on request", async () => {
    const history = Array.from({ length: 12 }, (_, index) =>
      item(index + 1, `Mod ${index + 1}`),
    );
    const { user } = renderHistory(history);
    await screen.findByText("Mod 12");

    expect(names()).toHaveLength(10);
    await user.click(screen.getByRole("button", { name: "Show 2 more" }));

    expect(names()).toHaveLength(12);
    expect(screen.queryByRole("button", { name: /Show \d+ more/ })).toBeNull();
  });

  it("switches between the list and the grid", async () => {
    const { user } = renderHistory([item(1, "Mod A")]);
    await screen.findByText("Mod A");

    await user.click(screen.getByRole("button", { name: "Grid view" }));

    expect(
      screen
        .getByRole("button", { name: "Grid view" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(screen.getByText("Mod A")).toBeTruthy();
  });
});
