import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { WorkshopDetail } from "@/features/workshop/workshop-detail/WorkshopDetail";
import { deferred, fails, type Answers } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

vi.mock("@/components/skin-runner", () => ({ SkinRunner: () => null }));

type Workshops = RouterOutput["user"]["workshops"];
type RaceMod = Workshops["get"]["mods"][number];
type PackRow = Workshops["getPack"]["mods"][number];
type Project = RaceMod["project"];

const STAMP = "2026-11-01T12:00:00.000Z";

const WORKSHOP: Workshops["get"]["workshop"] = {
  status: "open",
  id: 7,
  description: "Pick what ships next",
  name: "Create Season",
  createdAt: STAMP,
  slug: "create-season",
  updatedAt: STAMP,
  classId: 6,
  modpackId: 1,
  gameVersion: "1.21.1",
  modLoaderType: 6,
  baseModpackProjectId: null,
  maxModsPerUser: 3,
  maxUpvotesPerUser: 5,
};

function project(id: number, name: string, extra: Partial<Project> = {}) {
  return {
    id,
    categories: [{ name: "Technology" }],
    summary: null,
    name,
    environment: "both",
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    thumbnailUrl: null,
    classId: 6,
    websiteUrl: null,
    primaryAuthor: null,
    downloadCount: 1000,
    dateReleased: STAMP,
    allowModDistribution: true,
    environmentSource: "manual",
    ...extra,
  } satisfies Project;
}

function raceMod(
  id: number,
  name: string,
  extra: Partial<RaceMod> = {},
): RaceMod {
  return {
    status: "pending",
    id,
    note: null,
    createdAt: `2026-11-0${id}T12:00:00.000Z`,
    required: false,
    project: project(100 + id, name),
    updatedAt: STAMP,
    fileName: null,
    curseforgeProjectId: 100 + id,
    rejectNote: null,
    fileId: null,
    fileReleaseType: null,
    liveInVersion: null,
    workshopId: WORKSHOP.id,
    rejectReason: null,
    fileChosen: false,
    upvoteCount: 0,
    submitterName: null,
    submitterUuid: null,
    discordThreadUrl: null,
    dependencies: [],
    submittedByMe: false,
    ...extra,
  };
}

function packRow(id: number, name: string, extra: Partial<PackRow> = {}) {
  return {
    id,
    origin: "import",
    createdAt: STAMP,
    required: true,
    project: project(500 + id, name),
    updatedAt: STAMP,
    fileName: null,
    curseforgeProjectId: 500 + id,
    modpackId: 1,
    workshopModId: null,
    addedBy: null,
    fileId: null,
    fileReleaseType: null,
    liveAt: null,
    liveInVersion: "1.0.0",
    droppedFromManifestAt: null,
    upvoteCount: null,
    suggestedByName: null,
    requiredBy: [],
    suggestionWorkshopId: null,
    suggestionWorkshopName: null,
    ...extra,
  } satisfies PackRow;
}

const MODS = [
  raceMod(1, "Create Aeronautics", { upvoteCount: 2 }),
  raceMod(2, "Steam Rails", { upvoteCount: 5 }),
  raceMod(3, "Farmers Delight", { status: "in_pack" }),
];

const PACK: Workshops["getPack"] = {
  mods: [packRow(1, "Create")],
  modpack: { name: "Createrington", description: null, curseforgeUrl: null },
};

function answersOf(overrides: Answers = {}): Answers {
  return {
    "user.workshops.get": { workshop: WORKSHOP, mods: MODS },
    "user.workshops.myUpvotes": {
      modIds: [],
      maxUpvotes: 5,
      votesRemaining: 5,
    } satisfies Workshops["myUpvotes"],
    "user.workshops.getPack": PACK,
    ...overrides,
  };
}

function rowOf(name: string): HTMLElement {
  const row = screen.getByText(name).closest<HTMLElement>('[role="button"]');
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

function votesLeft(text: string) {
  return screen.findByText(
    (_, element) => element?.tagName === "SPAN" && element.textContent === text,
  );
}

function show(
  overrides: Answers = {},
  path = "/workshop/create-season",
  user: typeof PLAYER | null = PLAYER,
) {
  return renderWith(<WorkshopDetail />, {
    answers: answersOf(overrides),
    path,
    route: "/workshop/:slug",
    user,
  });
}

describe("WorkshopDetail", () => {
  it("ranks pending suggestions by upvotes and shows the votes left", async () => {
    show();

    expect(
      await screen.findByRole("heading", { name: "Create Season" }),
    ).toBeTruthy();
    expect(within(rowOf("Steam Rails")).getByText("#1")).toBeTruthy();
    expect(within(rowOf("Create Aeronautics")).getByText("#2")).toBeTruthy();
    expect(screen.queryByText("Farmers Delight")).toBeNull();
    expect(await votesLeft("5 of 5 votes left")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Suggest mods" }).getAttribute("href"),
    ).toBe("/workshop/create-season/suggest");
  });

  it("asks for the workshop by the slug in the address", async () => {
    const { backend } = show();
    await screen.findByText("Steam Rails");

    expect(backend.inputsOf("user.workshops.get")).toEqual([
      { slug: "create-season" },
    ]);
    expect(backend.inputsOf("user.workshops.myUpvotes")).toEqual([
      { workshopId: 7 },
    ]);
  });

  it("sends the upvote for the clicked mod and counts it right away", async () => {
    const vote = deferred<Workshops["upvoteMod"]>();
    const { user, backend } = show({
      "user.workshops.upvoteMod": () => vote.promise,
    });
    await screen.findByText("Steam Rails");
    const heart = within(rowOf("Create Aeronautics")).getByRole("button", {
      name: "Upvote",
    });
    await waitFor(() => expect(heart).toHaveProperty("disabled", false));

    await user.click(heart);

    await waitFor(() =>
      expect(backend.inputsOf("user.workshops.upvoteMod")).toEqual([
        { workshopModId: 1 },
      ]),
    );
    expect(heart.textContent).toBe("3");
    expect(await votesLeft("4 of 5 votes left")).toBeTruthy();
    vote.resolve({ upvoted: true, upvoteCount: 3, votesRemaining: 4 });
    await waitFor(() =>
      expect(
        backend.routes().filter((r) => r === "user.workshops.get"),
      ).toHaveLength(2),
    );
  });

  it("keeps the hearts off for a signed-out visitor", async () => {
    show({}, "/workshop/create-season", null);

    const row = await screen.findByText("Steam Rails");
    const heart = within(
      row.closest<HTMLElement>('[role="button"]')!,
    ).getByRole("button", { name: "Upvote" });
    expect(heart).toHaveProperty("disabled", true);
  });

  it("tells a player with no votes left to free one up instead of voting", async () => {
    const { user, backend } = show({
      "user.workshops.myUpvotes": {
        modIds: [2],
        maxUpvotes: 1,
        votesRemaining: 0,
      },
    });
    await screen.findByText("Steam Rails");
    const heart = await within(rowOf("Create Aeronautics")).findByRole(
      "button",
      { name: "Upvote (no votes left)" },
    );
    await waitFor(() => expect(heart).toHaveProperty("disabled", false));

    await user.click(heart);

    expect(
      await screen.findByText(
        "You're out of votes. Remove an upvote to free one up.",
      ),
    ).toBeTruthy();
    expect(backend.inputsOf("user.workshops.upvoteMod")).toEqual([]);
    expect(
      within(rowOf("Steam Rails")).getByRole("button", {
        name: "Remove upvote",
      }),
    ).toHaveProperty("disabled", false);
  });

  it("lets a player upvote their own suggestion with no votes left", async () => {
    show({
      "user.workshops.get": {
        workshop: WORKSHOP,
        mods: [raceMod(1, "Create Aeronautics", { submittedByMe: true })],
      },
      "user.workshops.myUpvotes": {
        modIds: [],
        maxUpvotes: 1,
        votesRemaining: 0,
      },
    });
    await screen.findByText("Create Aeronautics");

    const heart = within(rowOf("Create Aeronautics")).getByRole("button", {
      name: "Upvote",
    });
    await waitFor(() => expect(heart).toHaveProperty("disabled", false));
  });

  it("closes voting and suggestions on a closed workshop", async () => {
    show({
      "user.workshops.get": {
        workshop: { ...WORKSHOP, status: "closed" },
        mods: MODS,
      },
    });

    expect(
      await screen.findByText("This workshop is closed for suggestions."),
    ).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Suggest mods" })).toBeNull();
    expect(screen.queryByText(/votes left/)).toBeNull();
    expect(
      within(rowOf("Steam Rails")).getByRole("button", { name: "Upvote" }),
    ).toHaveProperty("disabled", true);
  });

  it("invites the first suggestion when nothing is pending", async () => {
    show({ "user.workshops.get": { workshop: WORKSHOP, mods: [] } });

    expect(
      await screen.findByText(
        "No suggestions yet, be the first to suggest a mod!",
      ),
    ).toBeTruthy();
  });

  it("shows the page-not-found screen for an unknown slug", async () => {
    show({ "user.workshops.get": fails("NOT_FOUND") });

    expect(await screen.findByText("Page not found")).toBeTruthy();
  });

  it("explains that the workshop is closed when the feature is off", async () => {
    show({ "user.workshops.get": fails("FORBIDDEN") });

    expect(
      await screen.findByText("The workshop is closed right now"),
    ).toBeTruthy();
  });

  it("offers a retry when the workshop fails to load", async () => {
    const { user, backend } = show({
      "user.workshops.get": fails("INTERNAL_SERVER_ERROR", "Database down"),
    });
    expect(await screen.findByText("Database down")).toBeTruthy();

    backend.answer("user.workshops.get", { workshop: WORKSHOP, mods: MODS });
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("Steam Rails")).toBeTruthy();
  });

  it("shows a retry for the pack strip when the pack fails", async () => {
    show({
      "user.workshops.getPack": fails("INTERNAL_SERVER_ERROR", "Pack broke"),
    });

    expect(await screen.findByText("Pack broke")).toBeTruthy();
    expect(screen.getByText("Steam Rails")).toBeTruthy();
  });

  it("filters to the mods the player voted for with the votes sort", async () => {
    show(
      {
        "user.workshops.myUpvotes": {
          modIds: [1],
          maxUpvotes: 5,
          votesRemaining: 4,
        },
      },
      "/workshop/create-season?sort=votes",
    );

    expect(await screen.findByText("Create Aeronautics")).toBeTruthy();
    expect(screen.queryByText("Steam Rails")).toBeNull();
  });

  it("filters by the category in the address", async () => {
    show(
      {
        "user.workshops.get": {
          workshop: WORKSHOP,
          mods: [
            raceMod(1, "Create Aeronautics"),
            raceMod(2, "Ars Nouveau", {
              project: project(102, "Ars Nouveau", {
                categories: [{ name: "Magic" }],
              }),
            }),
          ],
        },
      },
      "/workshop/create-season?category=Magic",
    );

    expect(await screen.findByText("Ars Nouveau")).toBeTruthy();
    expect(screen.queryByText("Create Aeronautics")).toBeNull();
  });

  it("says nothing matches a filter with no results", async () => {
    show({}, "/workshop/create-season?category=Magic");

    expect(
      await screen.findByText("No suggestions match your search."),
    ).toBeTruthy();
  });

  it("searches ruled-out mods and the pack as the player types", async () => {
    const { user, backend } = show({
      "user.workshops.listRejected": [
        raceMod(4, "Steam Punk", {
          status: "rejected",
          rejectReason: "incompatible",
        }),
      ],
      "user.workshops.getPack": {
        ...PACK,
        mods: [packRow(1, "Steam Engines")],
      },
    });
    await screen.findByText("Create Aeronautics");

    await user.type(
      screen.getByPlaceholderText("Search all suggestions..."),
      "steam",
    );

    expect(await screen.findByText("Steam Punk")).toBeTruthy();
    expect(screen.getByText("Incompatible")).toBeTruthy();
    expect(screen.getByText("Steam Rails")).toBeTruthy();
    expect(screen.queryByText("Create Aeronautics")).toBeNull();
    expect(screen.getByRole("heading", { name: "Suggestions" })).toBeTruthy();
    expect(screen.getAllByText("Steam Engines").length).toBeGreaterThan(0);
    expect(backend.inputsOf("user.workshops.listRejected")).toEqual([
      { workshopId: 7 },
    ]);
  });

  it("links a search with no match to suggesting it", async () => {
    const { user } = show({ "user.workshops.listRejected": [] });
    await screen.findByText("Create Aeronautics");

    await user.type(
      screen.getByPlaceholderText("Search all suggestions..."),
      "jei mod",
    );

    const link = await screen.findByRole("link", {
      name: "Suggest it yourself",
    });
    expect(link.getAttribute("href")).toBe(
      "/workshop/create-season/suggest?q=jei%20mod",
    );
  });

  it("shows ten suggestions at a time", async () => {
    const many = Array.from({ length: 12 }, (_, index) =>
      raceMod(index + 1, `Mod ${String(index + 1).padStart(2, "0")}`, {
        upvoteCount: 20 - index,
      }),
    );
    const { user } = show({
      "user.workshops.get": { workshop: WORKSHOP, mods: many },
    });
    await screen.findByText("Mod 01");
    expect(screen.queryByText("Mod 11")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Show 2 more" }));

    expect(screen.getByText("Mod 12")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /^Show \d+ more$/ }),
    ).toBeNull();
  });

  it("opens a mod's details when its row is clicked", async () => {
    const { user, backend } = show({
      "user.workshops.getMod": {
        project: {
          ...project(102, "Steam Rails"),
          createdAt: STAMP,
          updatedAt: STAMP,
          screenshots: [],
          dateModified: null,
          isAvailable: true,
          refreshedAt: STAMP,
        },
        mod: { ...MODS[1], note: "Trains everywhere" },
        upvoteCount: 5,
      } satisfies Workshops["getMod"],
    });
    await screen.findByText("Steam Rails");

    await user.click(rowOf("Steam Rails"));

    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Trains everywhere")).toBeTruthy();
    expect(backend.inputsOf("user.workshops.getMod")).toEqual([
      { workshopModId: 2 },
    ]);
  });
});
