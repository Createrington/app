import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { WorkshopPack } from "@/features/workshop/workshop-pack/WorkshopPack";
import { deferred, fails, type Answers } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

type Workshop = RouterOutput["user"]["workshops"]["get"]["workshop"];
type Pack = RouterOutput["user"]["workshops"]["getPack"];
type PackMod = Pack["mods"][number];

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

function packMod(
  id: number,
  name: string,
  overrides: Partial<PackMod> = {},
  categories: string[] = [],
): PackMod {
  return {
    id,
    origin: "import",
    createdAt: "2026-11-01T12:00:00.000Z",
    updatedAt: "2026-11-01T12:00:00.000Z",
    required: false,
    project: {
      id: id + 1000,
      name,
      slug: name.toLowerCase().replace(/\s+/g, "-"),
      categories: categories.map((category) => ({ name: category })),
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
    ...overrides,
  };
}

const MODS = [
  packMod(1, "Sodium", {}, ["Performance"]),
  packMod(2, "Create", { origin: "suggestion", suggestedByName: "Alex" }, [
    "Technology",
  ]),
  packMod(3, "Applied Energistics", {}, ["Technology", "Storage"]),
];

function pack(overrides: Partial<Pack> = {}): Pack {
  return {
    mods: MODS,
    modpack: {
      name: "Createrington",
      description: "The season pack.",
      curseforgeUrl:
        "https://www.curseforge.com/minecraft/modpacks/createrington",
    },
    ...overrides,
  };
}

function answersWith(overrides: Answers = {}): Answers {
  return {
    "user.workshops.get": { workshop: WORKSHOP, mods: [] },
    "user.workshops.getPack": pack(),
    ...overrides,
  };
}

function renderPage(answers: Answers, path = "/workshop/autumn/pack") {
  return renderWith(<WorkshopPack />, {
    user: PLAYER,
    path,
    route: "/workshop/:slug/pack",
    answers,
  });
}

function modNames() {
  return ["Applied Energistics", "Create", "Sodium"].filter((name) =>
    screen.queryByText(name),
  );
}

describe("WorkshopPack", () => {
  it("shows a loading state while the workshop loads", async () => {
    const pending = deferred();
    renderPage(answersWith({ "user.workshops.get": pending.promise }));

    expect(screen.getByText("Loading the pack...")).toBeTruthy();
    pending.resolve({ workshop: WORKSHOP, mods: [] });
    expect(await screen.findByText("All 3 mods")).toBeTruthy();
  });

  it("lists every mod in the pack by name", async () => {
    const { backend } = renderPage(answersWith());

    expect(await screen.findByText("All 3 mods")).toBeTruthy();
    const rendered = screen
      .getAllByText(/^(Applied Energistics|Create|Sodium)$/)
      .map((element) => element.textContent);
    expect(rendered).toEqual(["Applied Energistics", "Create", "Sodium"]);
    expect(backend.inputsOf("user.workshops.getPack")).toEqual([
      { workshopId: 7 },
    ]);
  });

  it("links to the pack on CurseForge with its own description", async () => {
    renderPage(answersWith());

    const link = await screen.findByRole("link", {
      name: /Get the pack on CurseForge/,
    });
    expect(link.getAttribute("href")).toBe(
      "https://www.curseforge.com/minecraft/modpacks/createrington",
    );
    expect(screen.getByText("The season pack.")).toBeTruthy();
  });

  it("falls back to a stock description and hides a link that is not http", async () => {
    renderPage(
      answersWith({
        "user.workshops.getPack": pack({
          modpack: {
            name: "Createrington",
            description: null,
            curseforgeUrl: "javascript:alert(1)",
          },
        }),
      }),
    );

    expect(
      await screen.findByText(/Everything running on the server right now/),
    ).toBeTruthy();
    expect(
      screen.queryByRole("link", { name: /Get the pack on CurseForge/ }),
    ).toBeNull();
  });

  it("keeps only the mods players voted in", async () => {
    renderPage(answersWith(), "/workshop/autumn/pack?source=voted");

    expect(await screen.findByText("1 mod")).toBeTruthy();
    expect(modNames()).toEqual(["Create"]);
  });

  it("keeps only the base pack mods", async () => {
    renderPage(answersWith(), "/workshop/autumn/pack?source=base");

    expect(await screen.findByText("2 mods")).toBeTruthy();
    expect(modNames()).toEqual(["Applied Energistics", "Sodium"]);
  });

  it("filters by a category from the address", async () => {
    renderPage(answersWith(), "/workshop/autumn/pack?category=Technology");

    expect(await screen.findByText("2 mods")).toBeTruthy();
    expect(modNames()).toEqual(["Applied Energistics", "Create"]);
  });

  it("changes the source from the filter and writes it to the address", async () => {
    const { user } = renderPage(answersWith());
    await screen.findByText("All 3 mods");

    await user.click(screen.getAllByRole("combobox")[0]);
    await user.click(
      await screen.findByRole("option", { name: "Voted in by players" }),
    );

    expect(await screen.findByText("1 mod")).toBeTruthy();
    expect(modNames()).toEqual(["Create"]);
  });

  it("searches names and the player who suggested a mod", async () => {
    const { user } = renderPage(answersWith());
    await screen.findByText("All 3 mods");

    await user.type(screen.getByPlaceholderText("Search the pack..."), "alex");

    expect(await screen.findByText("1 mod")).toBeTruthy();
    expect(modNames()).toEqual(["Create"]);
  });

  it("says so when no mod matches the search", async () => {
    renderPage(answersWith(), "/workshop/autumn/pack?q=zzz");

    expect(await screen.findByText("No mods match your search.")).toBeTruthy();
  });

  it("says so when the pack is empty", async () => {
    renderPage(answersWith({ "user.workshops.getPack": pack({ mods: [] }) }));

    expect(await screen.findByText("Nothing in the pack yet.")).toBeTruthy();
    expect(screen.getByText("All 0 mods")).toBeTruthy();
  });

  it("shows the error when the pack cannot be loaded", async () => {
    renderPage(
      answersWith({
        "user.workshops.getPack": fails(
          "INTERNAL_SERVER_ERROR",
          "Pack is unavailable",
        ),
      }),
    );

    expect(await screen.findByText("Pack is unavailable")).toBeTruthy();
  });

  it("shows ten mods and reveals the rest on request", async () => {
    const mods = Array.from({ length: 12 }, (_, index) =>
      packMod(index + 1, `Mod ${String(index + 1).padStart(2, "0")}`),
    );
    const { user } = renderPage(
      answersWith({ "user.workshops.getPack": pack({ mods }) }),
    );
    await screen.findByText("All 12 mods");

    expect(screen.getAllByText(/^Mod \d+$/)).toHaveLength(10);
    await user.click(screen.getByRole("button", { name: "Show 2 more" }));

    expect(screen.getAllByText(/^Mod \d+$/)).toHaveLength(12);
  });

  it("shows the not found page for an unknown workshop", async () => {
    renderPage({ "user.workshops.get": fails("NOT_FOUND") });

    expect(await screen.findByText("Page not found")).toBeTruthy();
  });
});
