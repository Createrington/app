import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import type { RaceMod } from "@/features/workshop/workshop-detail/components/Leaderboard";
import {
  useRaceView,
  type SortMode,
} from "@/features/workshop/workshop-detail/hooks/use-race-view";
import { renderHookWith } from "@/test/render";

type PackRow = RouterOutput["user"]["workshops"]["getPack"]["mods"][number];

const STAMP = "2026-11-01T12:00:00.000Z";

function project(name: string, categories: string[], author: string | null) {
  return {
    id: 1,
    categories: categories.map((category) => ({ name: category })),
    summary: null,
    name,
    environment: "both" as const,
    slug: name.toLowerCase(),
    thumbnailUrl: null,
    classId: 6,
    websiteUrl: null,
    primaryAuthor: author,
    downloadCount: 1,
    dateReleased: STAMP,
    allowModDistribution: true,
    environmentSource: null,
  };
}

function raceMod(
  id: number,
  name: string,
  extra: Partial<RaceMod> & { categories?: string[]; author?: string } = {},
): RaceMod {
  const { categories = ["Technology"], author = null, ...rest } = extra;
  return {
    status: "pending",
    id,
    note: null,
    createdAt: STAMP,
    required: false,
    project: project(name, categories, author),
    updatedAt: STAMP,
    fileName: null,
    curseforgeProjectId: id,
    rejectNote: null,
    fileId: null,
    fileReleaseType: null,
    liveInVersion: null,
    workshopId: 7,
    rejectReason: null,
    fileChosen: false,
    upvoteCount: 0,
    submitterName: null,
    submitterUuid: null,
    discordThreadUrl: null,
    dependencies: [],
    submittedByMe: false,
    ...rest,
  };
}

function packRow(
  id: number,
  name: string,
  origin: PackRow["origin"],
  author: string | null = null,
): PackRow {
  return {
    id,
    origin,
    createdAt: STAMP,
    required: true,
    project: project(name, ["Technology"], author),
    updatedAt: STAMP,
    fileName: null,
    curseforgeProjectId: id,
    modpackId: 1,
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

const MODS = [
  raceMod(1, "Aeronautics", {
    upvoteCount: 3,
    createdAt: "2026-11-02T12:00:00.000Z",
  }),
  raceMod(2, "Steam Rails", {
    upvoteCount: 3,
    createdAt: "2026-11-01T12:00:00.000Z",
    categories: ["Transport", "Technology"],
  }),
  raceMod(3, "Ars Nouveau", {
    upvoteCount: 8,
    createdAt: "2026-11-03T12:00:00.000Z",
    categories: ["Magic"],
    author: "baileyholl",
  }),
  raceMod(4, "Farmers Delight", { status: "in_pack", upvoteCount: 20 }),
];

interface ViewOptions {
  query?: string;
  category?: string;
  sortMode?: SortMode;
  upvotedModIds?: number[];
  rejectedMods?: RaceMod[];
  packRows?: PackRow[];
}

function view({
  query = "",
  category = "all",
  sortMode = "top",
  upvotedModIds = [],
  rejectedMods = [],
  packRows = [],
}: ViewOptions = {}) {
  return renderHookWith(() =>
    useRaceView({
      mods: MODS,
      rejectedMods,
      upvotedModIds,
      packRows,
      query,
      category,
      sortMode,
    }),
  ).result.current;
}

function names(mods: RaceMod[]) {
  return mods.map((mod) => mod.project.name);
}

describe("useRaceView", () => {
  it("ranks pending mods by upvotes, then by who was first", () => {
    const race = view();

    expect(names(race.visible)).toEqual([
      "Ars Nouveau",
      "Steam Rails",
      "Aeronautics",
    ]);
    expect(race.rankById.get(3)).toBe(1);
    expect(race.rankById.get(1)).toBe(3);
    expect(race.rankById.has(4)).toBe(false);
    expect(race.maxRaceCount).toBe(8);
  });

  it("collects every category once in alphabetical order", () => {
    expect(view().categories).toEqual(["Magic", "Technology", "Transport"]);
  });

  it("puts the newest suggestion first with the newest sort", () => {
    expect(names(view({ sortMode: "new" }).visible)).toEqual([
      "Ars Nouveau",
      "Aeronautics",
      "Steam Rails",
    ]);
  });

  it("keeps only the player's own votes with the votes sort", () => {
    expect(
      names(view({ sortMode: "votes", upvotedModIds: [2] }).visible),
    ).toEqual(["Steam Rails"]);
  });

  it("filters by category", () => {
    expect(names(view({ category: "Transport" }).visible)).toEqual([
      "Steam Rails",
    ]);
  });

  it("searches every status, ruled-out mods included, by name and author", () => {
    const rejected = raceMod(5, "Steam Punk", { status: "rejected" });

    expect(
      names(view({ query: "steam", rejectedMods: [rejected] }).visible),
    ).toEqual(["Steam Rails", "Steam Punk"]);
    expect(names(view({ query: "farmers" }).visible)).toEqual([
      "Farmers Delight",
    ]);
    expect(names(view({ query: "bailey" }).visible)).toEqual(["Ars Nouveau"]);
  });

  it("matches pack mods that did not come from a suggestion while searching", () => {
    const packRows = [
      packRow(1, "Steam Engines", "import"),
      packRow(2, "Steam Rails", "suggestion"),
      packRow(3, "Ponder", "dependency", "steamwork"),
    ];

    expect(
      view({ query: "steam", packRows }).packMatches.map(
        (row) => row.project.name,
      ),
    ).toEqual(["Steam Engines", "Ponder"]);
    expect(view({ packRows }).packMatches).toEqual([]);
    expect(
      view({ query: "steam", packRows, sortMode: "votes" }).packMatches,
    ).toEqual([]);
  });

  it("copes with data that has not loaded yet", () => {
    const race = renderHookWith(() =>
      useRaceView({
        mods: undefined,
        rejectedMods: undefined,
        upvotedModIds: undefined,
        packRows: undefined,
        query: "",
        category: "all",
        sortMode: "top",
      }),
    ).result.current;

    expect(race.visible).toEqual([]);
    expect(race.maxRaceCount).toBe(1);
    expect(race.categories).toEqual([]);
  });
});
