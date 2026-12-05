import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { ModSearch } from "@/features/workshop/workshop-suggest/components/mod-search";
import { fails } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

type Suggestion = RouterOutput["user"]["workshops"]["mySuggestions"][number];
type SearchResult = RouterOutput["user"]["workshops"]["searchProjects"][number];

const WORKSHOP = { id: 7, maxModsPerUser: 2 };

function result(
  id: number,
  name: string,
  overrides: Partial<SearchResult> = {},
): SearchResult {
  return {
    id,
    name,
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    summary: null,
    thumbnailUrl: null,
    classId: 6,
    websiteUrl: `https://www.curseforge.com/minecraft/mc-mods/${id}`,
    primaryAuthor: null,
    downloadCount: 0,
    claimed: false,
    rejected: false,
    inModpack: false,
    ...overrides,
  };
}

function suggestion(
  id: number,
  curseforgeProjectId: number,
  status: Suggestion["status"] = "pending",
): Suggestion {
  return {
    id,
    status,
    note: null,
    createdAt: "2026-11-01T12:00:00.000Z",
    updatedAt: "2026-11-01T12:00:00.000Z",
    required: false,
    project: {
      id: curseforgeProjectId,
      name: `Project ${curseforgeProjectId}`,
      slug: `project-${curseforgeProjectId}`,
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
    curseforgeProjectId,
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

function renderSearch({
  answers = {},
  suggestions = [],
  packProjectIds = new Set<number>(),
  initialQuery = "create",
}: {
  answers?: Record<string, unknown>;
  suggestions?: Suggestion[];
  packProjectIds?: Set<number>;
  initialQuery?: string;
} = {}) {
  return renderWith(
    <ModSearch
      workshop={WORKSHOP}
      suggestions={suggestions}
      packProjectIds={packProjectIds}
      initialQuery={initialQuery}
    />,
    { user: PLAYER, answers },
  );
}

describe("ModSearch", () => {
  it("searches CurseForge for the trimmed query once typing pauses", async () => {
    const { user, backend } = renderSearch({
      initialQuery: "",
      answers: {
        "user.workshops.searchProjects": [
          result(1, "Create", { primaryAuthor: "simibubi" }),
        ],
      },
    });

    await user.type(
      screen.getByPlaceholderText("Search CurseForge..."),
      "  create  ",
    );

    expect(await screen.findByText("Create")).toBeTruthy();
    expect(backend.inputsOf("user.workshops.searchProjects")).toEqual([
      { workshopId: 7, query: "create" },
    ]);
  });

  it("shows the author and the shortened download count of a result", async () => {
    renderSearch({
      answers: {
        "user.workshops.searchProjects": [
          result(1, "Create", {
            primaryAuthor: "simibubi",
            downloadCount: 12_345_678,
            summary: "Building tools",
          }),
        ],
      },
    });

    expect(
      await screen.findByText("by simibubi · 12.3M downloads · Building tools"),
    ).toBeTruthy();
  });

  it("explains why a result cannot be suggested", async () => {
    renderSearch({
      suggestions: [suggestion(50, 4)],
      packProjectIds: new Set([1]),
      answers: {
        "user.workshops.searchProjects": [
          result(1, "Pack Mod"),
          result(2, "Bundled Mod", { inModpack: true }),
          result(3, "Rejected Mod", { rejected: true }),
          result(4, "My Mod"),
          result(5, "Claimed Mod", { claimed: true }),
          result(6, "Free Mod"),
        ],
      },
    });

    await screen.findByText("Free Mod");
    expect(screen.getAllByText("Already in the pack")).toHaveLength(2);
    expect(screen.getByText("Ruled out by the team")).toBeTruthy();
    expect(screen.getByText("In your suggestions")).toBeTruthy();
    expect(screen.getByText("Already suggested")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Suggest" })).toHaveLength(1);
  });

  it("says so when nothing compatible matches", async () => {
    renderSearch({ answers: { "user.workshops.searchProjects": [] } });

    expect(await screen.findByText("No compatible mods found.")).toBeTruthy();
  });

  it("says so when the search fails", async () => {
    renderSearch({
      answers: { "user.workshops.searchProjects": fails("TOO_MANY_REQUESTS") },
    });

    expect(
      await screen.findByText("Search failed. Try again in a moment."),
    ).toBeTruthy();
  });

  it("asks for a note of at least ten characters before suggesting", async () => {
    const { user } = renderSearch({
      answers: { "user.workshops.searchProjects": [result(6, "Free Mod")] },
    });

    await user.click(await screen.findByRole("button", { name: "Suggest" }));
    const note = screen.getByPlaceholderText(
      "Why this one? What does it add to the pack?",
    );
    await user.type(note, "too short");

    expect(screen.getByText("At least 10 characters.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Suggest" })).toHaveProperty(
      "disabled",
      true,
    );

    await user.type(note, "!");

    expect(screen.getByText("Press Enter to submit.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Suggest" })).toHaveProperty(
      "disabled",
      false,
    );
  });

  it("suggests the mod with the trimmed note and confirms it", async () => {
    const created = suggestion(60, 6);
    created.project.name = "Free Mod";
    const { user, backend } = renderSearch({
      answers: {
        "user.workshops.searchProjects": [result(6, "Free Mod")],
        "user.workshops.suggestMod": created,
      },
    });

    await user.click(await screen.findByRole("button", { name: "Suggest" }));
    await user.type(
      screen.getByPlaceholderText(
        "Why this one? What does it add to the pack?",
      ),
      "  Adds great trains  ",
    );
    await user.click(screen.getByRole("button", { name: "Suggest" }));

    expect(
      await screen.findByText('"Free Mod" suggested, awaiting review'),
    ).toBeTruthy();
    expect(backend.inputsOf("user.workshops.suggestMod")).toEqual([
      { workshopId: 7, projectId: 6, note: "Adds great trains" },
    ]);
  });

  it("submits the note with Enter", async () => {
    const { user, backend } = renderSearch({
      answers: {
        "user.workshops.searchProjects": [result(6, "Free Mod")],
        "user.workshops.suggestMod": suggestion(60, 6),
      },
    });

    await user.click(await screen.findByRole("button", { name: "Suggest" }));
    await user.type(
      screen.getByPlaceholderText(
        "Why this one? What does it add to the pack?",
      ),
      "Adds great trains{Enter}",
    );

    await waitFor(() =>
      expect(backend.inputsOf("user.workshops.suggestMod")).toHaveLength(1),
    );
  });

  it("shows the server's reason when the suggestion is refused", async () => {
    const { user } = renderSearch({
      answers: {
        "user.workshops.searchProjects": [result(6, "Free Mod")],
        "user.workshops.suggestMod": fails(
          "CONFLICT",
          "Someone suggested this mod first",
        ),
      },
    });

    await user.click(await screen.findByRole("button", { name: "Suggest" }));
    await user.type(
      screen.getByPlaceholderText(
        "Why this one? What does it add to the pack?",
      ),
      "Adds great trains{Enter}",
    );

    expect(
      await screen.findByText("Someone suggested this mod first"),
    ).toBeTruthy();
  });

  it("closes the results and the note on Escape", async () => {
    const { user } = renderSearch({
      answers: { "user.workshops.searchProjects": [result(6, "Free Mod")] },
    });

    await user.click(await screen.findByRole("button", { name: "Suggest" }));
    fireEvent.keyDown(screen.getByPlaceholderText("Search CurseForge..."), {
      key: "Escape",
    });

    await waitFor(() => expect(screen.queryByText("Free Mod")).toBeNull());
    expect(
      screen.queryByPlaceholderText(
        "Why this one? What does it add to the pack?",
      ),
    ).toBeNull();
  });

  it("locks the search once every slot is used", () => {
    renderSearch({
      suggestions: [suggestion(50, 4), suggestion(51, 5)],
    });

    const input = screen.getByPlaceholderText("All slots used");
    expect(input).toHaveProperty("disabled", true);
    expect(
      screen.getByText("All 2 slots used. Remove a suggestion to add another."),
    ).toBeTruthy();
  });

  it("frees the search when a suggestion has left review", async () => {
    renderSearch({
      suggestions: [suggestion(50, 4), suggestion(51, 5, "rejected")],
      answers: { "user.workshops.searchProjects": [result(6, "Free Mod")] },
    });

    expect(await screen.findByText("Free Mod")).toBeTruthy();
    expect(screen.getByPlaceholderText("Search CurseForge...")).toHaveProperty(
      "disabled",
      false,
    );
  });
});
