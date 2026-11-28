import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { WorkshopSuggest } from "@/features/workshop/workshop-suggest/WorkshopSuggest";
import { deferred, fails, type Answers } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

type Workshop = RouterOutput["user"]["workshops"]["get"]["workshop"];
type Pack = RouterOutput["user"]["workshops"]["getPack"];
type PackMod = Pack["mods"][number];
type SearchResult = RouterOutput["user"]["workshops"]["searchProjects"][number];

const WORKSHOP: Workshop = {
  id: 7,
  status: "open",
  name: "Autumn Workshop",
  description: null,
  slug: "autumn",
  createdAt: "2026-11-01T12:00:00.000Z",
  updatedAt: "2026-11-01T12:00:00.000Z",
  classId: 6,
  modpackId: 3,
  gameVersion: "1.21.1",
  modLoaderType: 6,
  baseModpackProjectId: null,
  maxModsPerUser: 3,
  maxUpvotesPerUser: 5,
};

function packMod(id: number, curseforgeProjectId: number): PackMod {
  return {
    id,
    origin: "import",
    createdAt: "2026-11-01T12:00:00.000Z",
    updatedAt: "2026-11-01T12:00:00.000Z",
    required: false,
    project: {
      id: curseforgeProjectId,
      name: `Pack Mod ${id}`,
      slug: `pack-mod-${id}`,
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
    modpackId: 3,
    workshopModId: null,
    addedBy: null,
    fileId: null,
    fileReleaseType: null,
    liveAt: null,
    liveInVersion: null,
    droppedFromManifestAt: null,
    upvoteCount: null,
    suggestedByName: null,
    requiredBy: [],
    suggestionWorkshopId: null,
    suggestionWorkshopName: null,
  };
}

const PACK: Pack = {
  mods: [packMod(1, 500)],
  modpack: { name: "Createrington", description: null, curseforgeUrl: null },
};

function result(id: number, name: string): SearchResult {
  return {
    id,
    name,
    slug: name.toLowerCase(),
    summary: null,
    thumbnailUrl: null,
    classId: 6,
    websiteUrl: `https://www.curseforge.com/minecraft/mc-mods/${id}`,
    primaryAuthor: null,
    downloadCount: 0,
    claimed: false,
    rejected: false,
    inModpack: false,
  };
}

function answersWith(overrides: Answers = {}): Answers {
  return {
    "user.workshops.get": { workshop: WORKSHOP, mods: [] },
    "user.workshops.mySuggestions": [],
    "user.workshops.getPack": PACK,
    "user.workshops.mySuggestBan": null,
    "user.workshops.mySuggestionHistory": [],
    ...overrides,
  };
}

function renderPage(answers: Answers, path = "/workshop/autumn/suggest") {
  return renderWith(<WorkshopSuggest />, {
    user: PLAYER,
    path,
    route: "/workshop/:slug/suggest",
    answers,
  });
}

describe("WorkshopSuggest", () => {
  it("shows a loading state while the workshop loads", async () => {
    const pending = deferred();
    renderPage(answersWith({ "user.workshops.get": pending.promise }));

    expect(screen.getByText("Loading workshop...")).toBeTruthy();
    pending.resolve({ workshop: WORKSHOP, mods: [] });
    expect(
      await screen.findByRole("heading", { name: "Suggest mods" }),
    ).toBeTruthy();
  });

  it("asks for the workshop by the slug in the address", async () => {
    const { backend } = renderPage(answersWith());

    await screen.findByRole("heading", { name: "Suggest mods" });
    expect(backend.inputsOf("user.workshops.get")).toEqual([
      { slug: "autumn" },
    ]);
    expect(backend.inputsOf("user.workshops.mySuggestions")).toEqual([
      { workshopId: 7 },
    ]);
  });

  it("shows the not found page for an unknown workshop", async () => {
    renderPage({ "user.workshops.get": fails("NOT_FOUND") });

    expect(await screen.findByText("Page not found")).toBeTruthy();
  });

  it("says the workshop is closed while the feature is off", async () => {
    renderPage({ "user.workshops.get": fails("FORBIDDEN") });

    expect(
      await screen.findByText("The workshop is closed right now"),
    ).toBeTruthy();
  });

  it("shows the error when the player's suggestions cannot be loaded", async () => {
    renderPage(
      answersWith({
        "user.workshops.mySuggestions": fails(
          "INTERNAL_SERVER_ERROR",
          "Suggestions are unavailable",
        ),
      }),
    );

    expect(await screen.findByText("Suggestions are unavailable")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Suggest mods" })).toBeNull();
  });

  it("offers the search on an open workshop", async () => {
    renderPage(answersWith());

    expect(
      await screen.findByPlaceholderText("Search CurseForge..."),
    ).toBeTruthy();
    expect(screen.getByText("0 / 3")).toBeTruthy();
    expect(screen.getByText("Back to Autumn Workshop")).toBeTruthy();
  });

  it("hides the search once the workshop is closed", async () => {
    renderPage(
      answersWith({
        "user.workshops.get": {
          workshop: { ...WORKSHOP, status: "closed" },
          mods: [],
        },
      }),
    );

    expect(
      await screen.findByText("This workshop is closed for suggestions."),
    ).toBeTruthy();
    expect(screen.queryByPlaceholderText("Search CurseForge...")).toBeNull();
  });

  it("tells a player blocked in every workshop why and for how long", async () => {
    renderPage(
      answersWith({
        "user.workshops.mySuggestBan": {
          global: true,
          reason: "Spam suggestions",
          expiresAt: null,
        },
      }),
    );

    expect(
      await screen.findByText(
        /You are blocked from suggesting mods across every workshop permanently/,
      ),
    ).toBeTruthy();
    expect(screen.getByText(/Reason: Spam suggestions/)).toBeTruthy();
    expect(screen.queryByPlaceholderText("Search CurseForge...")).toBeNull();
  });

  it("names the end of a block limited to this workshop", async () => {
    renderPage(
      answersWith({
        "user.workshops.mySuggestBan": {
          global: false,
          reason: "Off-topic",
          expiresAt: "2026-12-24T12:00:00.000Z",
        },
      }),
    );

    expect(
      await screen.findByText(
        /blocked from suggesting mods in this workshop until/,
      ),
    ).toBeTruthy();
  });

  it("searches for the query carried in the address and marks mods in the pack", async () => {
    const { backend } = renderPage(
      answersWith({
        "user.workshops.searchProjects": [
          result(500, "Already Bundled"),
          result(501, "Fresh Mod"),
        ],
      }),
      "/workshop/autumn/suggest?q=bundled",
    );

    expect(await screen.findByText("Fresh Mod")).toBeTruthy();
    expect(screen.getByText("Already in the pack")).toBeTruthy();
    expect(backend.inputsOf("user.workshops.searchProjects")).toEqual([
      { workshopId: 7, query: "bundled" },
    ]);
  });

  it("keeps the page usable when the pack cannot be loaded", async () => {
    renderPage(
      answersWith({
        "user.workshops.getPack": fails(
          "INTERNAL_SERVER_ERROR",
          "Pack is unavailable",
        ),
      }),
    );

    expect(await screen.findByText("Pack is unavailable")).toBeTruthy();
    expect(screen.getByPlaceholderText("Search CurseForge...")).toBeTruthy();
  });
});
