import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  Leaderboard,
  type RaceItem,
  type RaceMod,
} from "@/features/workshop/workshop-detail/components/leaderboard";
import { renderWith } from "@/test/render";

const STAMP = "2026-11-01T12:00:00.000Z";

function raceMod(
  id: number,
  name: string,
  extra: Partial<RaceMod> = {},
): RaceMod {
  return {
    status: "pending",
    id,
    note: null,
    createdAt: STAMP,
    required: false,
    project: {
      id: 100 + id,
      categories: [{ name: "Technology" }],
      summary: "Adds trains",
      name,
      environment: "both",
      slug: `mod-${id}`,
      thumbnailUrl: null,
      classId: 6,
      websiteUrl: "https://www.curseforge.com/minecraft/mc-mods/example",
      primaryAuthor: "Railways Team",
      downloadCount: 1000,
      dateReleased: STAMP,
      allowModDistribution: true,
      environmentSource: "manual",
    },
    updatedAt: STAMP,
    fileName: null,
    curseforgeProjectId: 100 + id,
    rejectNote: null,
    fileId: null,
    fileReleaseType: null,
    liveInVersion: null,
    workshopId: 7,
    rejectReason: null,
    fileChosen: false,
    upvoteCount: 4,
    submitterName: "Steve",
    submitterUuid: "uuid-steve",
    discordThreadUrl: "https://discord.com/channels/1/2",
    dependencies: [],
    submittedByMe: false,
    ...extra,
  };
}

function item(mod: RaceMod, extra: Partial<RaceItem> = {}): RaceItem {
  return {
    mod,
    rank: 1,
    barPct: 50,
    upvoted: false,
    canUpvote: true,
    outOfVotes: false,
    ...extra,
  };
}

function show(items: RaceItem[], view: "list" | "grid" = "list") {
  const onOpen = vi.fn();
  const onUpvote = vi.fn();
  const rendered = renderWith(
    <Leaderboard
      items={items}
      allMods={items.map((entry) => entry.mod)}
      view={view}
      onOpen={onOpen}
      onUpvote={onUpvote}
    />,
  );
  return { ...rendered, onOpen, onUpvote };
}

function rowOf(name: string): HTMLElement {
  return screen.getByText(name).closest<HTMLElement>('[role="button"]')!;
}

describe("Leaderboard", () => {
  it("shows the rank, author and submitter of each suggestion", () => {
    show([item(raceMod(1, "Steam Rails"), { rank: 3 })]);

    const row = rowOf("Steam Rails");
    expect(within(row).getByText("#3")).toBeTruthy();
    expect(within(row).getByText("by Railways Team")).toBeTruthy();
    expect(within(row).getByText("Steve")).toBeTruthy();
  });

  it("shows the summary and first category on a grid card", () => {
    show([item(raceMod(1, "Steam Rails"))], "grid");

    const card = rowOf("Steam Rails");
    expect(within(card).getByText("Adds trains")).toBeTruthy();
    expect(within(card).getByText("Technology")).toBeTruthy();
  });

  it("opens a suggestion on click, Enter and Space", async () => {
    const { user, onOpen } = show([item(raceMod(1, "Steam Rails"))]);
    const row = rowOf("Steam Rails");

    await user.click(row);
    row.focus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");

    expect(onOpen).toHaveBeenCalledTimes(3);
    expect(onOpen).toHaveBeenCalledWith(1);
  });

  it("upvotes from the heart without opening the suggestion", async () => {
    const entry = item(raceMod(1, "Steam Rails"));
    const { user, onOpen, onUpvote } = show([entry]);

    await user.click(screen.getByRole("button", { name: "Upvote" }));

    expect(onUpvote).toHaveBeenCalledWith(entry);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("names the heart by whether the player already upvoted or is out of votes", () => {
    show([
      item(raceMod(1, "Steam Rails"), { upvoted: true }),
      item(raceMod(2, "Aeronautics"), { canUpvote: false, outOfVotes: true }),
      item(raceMod(3, "Diesel"), { canUpvote: false }),
    ]);

    expect(
      screen.getByRole("button", { name: "Remove upvote" }),
    ).toHaveProperty("disabled", false);
    expect(
      screen.getByRole("button", { name: "Upvote (no votes left)" }),
    ).toHaveProperty("disabled", false);
    expect(screen.getByRole("button", { name: "Upvote" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("shows the status instead of a heart once a mod leaves the race", () => {
    show([
      item(
        raceMod(1, "Steam Rails", {
          status: "in_pack",
          liveInVersion: "1.4.0",
        }),
        { rank: null },
      ),
      item(
        raceMod(2, "Aeronautics", {
          status: "rejected",
          rejectReason: "covered_by_other_mod",
        }),
        { rank: null },
      ),
      item(raceMod(3, "Diesel", { status: "rejected" }), { rank: null }),
    ]);

    expect(screen.queryByRole("button", { name: /Upvote/ })).toBeNull();
    expect(screen.getByText("In the pack").getAttribute("title")).toBe(
      "Live since 1.4.0",
    );
    expect(screen.getByText("Covered by another mod")).toBeTruthy();
    expect(within(rowOf("Diesel")).getByText("Ruled out")).toBeTruthy();
  });

  it("marks a project that is not a mod with its kind", () => {
    const mod = raceMod(1, "Fresh Textures");
    show([item({ ...mod, project: { ...mod.project, classId: 12 } })]);

    expect(screen.getByText("Resource pack")).toBeTruthy();
  });

  it("links the Discord thread and CurseForge page without opening the row", async () => {
    const { user, onOpen } = show([item(raceMod(1, "Steam Rails"))]);

    const discord = screen.getByRole("link", { name: "Discuss on Discord" });
    expect(discord.getAttribute("href")).toBe(
      "https://discord.com/channels/1/2",
    );
    expect(
      screen
        .getByRole("link", { name: "View on CurseForge" })
        .getAttribute("href"),
    ).toBe("https://www.curseforge.com/minecraft/mc-mods/example");

    await user.click(discord);

    expect(onOpen).not.toHaveBeenCalled();
  });
});
