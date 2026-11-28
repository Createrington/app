import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { Workshop } from "@/features/workshop/Workshop";
import { fails } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

type ListItem = RouterOutput["user"]["workshops"]["list"][number];
type Summary = NonNullable<ListItem["summary"]>;

const STAMP = "2026-11-01T12:00:00.000Z";

const SUMMARY: Summary = {
  packModCount: 6,
  pendingModCount: 1,
  suggestionCount: 3,
  participantCount: 2,
  participantSample: [
    { minecraftUuid: "uuid-steve", minecraftUsername: "Steve" },
  ],
  topMods: [
    {
      name: "Steam Rails",
      thumbnailUrl: null,
      primaryAuthor: "Railways Team",
      workshopModId: 2,
      upvoteCount: 9,
    },
  ],
  packModSample: [
    { id: 1, name: "Create", thumbnailUrl: null },
    { id: 2, name: "Farmers Delight", thumbnailUrl: null },
  ],
};

function workshop(id: number, extra: Partial<ListItem> = {}): ListItem {
  return {
    status: "open",
    id,
    description: "Pick what ships next",
    summary: SUMMARY,
    name: `Workshop ${id}`,
    createdAt: STAMP,
    slug: `workshop-${id}`,
    updatedAt: STAMP,
    classId: 6,
    modpackId: 1,
    gameVersion: "1.21.1",
    modLoaderType: 6,
    baseModpackProjectId: null,
    maxModsPerUser: 3,
    maxUpvotesPerUser: 5,
    ...extra,
  };
}

function show(answer: unknown) {
  return renderWith(<Workshop />, {
    answers: { "user.workshops.list": answer },
    user: PLAYER,
  });
}

describe("Workshop", () => {
  it("shows the open workshop with its numbers and leading suggestion", async () => {
    show([workshop(1)]);

    expect(
      await screen.findByRole("heading", { name: "Workshop 1" }),
    ).toBeTruthy();
    expect(screen.getByText("NeoForge")).toBeTruthy();
    expect(screen.getByText("Steam Rails")).toBeTruthy();
    expect(screen.getByText("by Railways Team")).toBeTruthy();
    expect(screen.getByText("+4")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Suggest & upvote mods" })
        .getAttribute("href"),
    ).toBe("/workshop/workshop-1");
    expect(
      screen.getByRole("link", { name: "See all 3 suggestions" }),
    ).toBeTruthy();
  });

  it("lists closed workshops under the earlier ones", async () => {
    show([workshop(1), workshop(2, { status: "closed" })]);

    const earlier = await screen.findByRole("heading", {
      name: "Earlier workshops",
    });
    const section = earlier.parentElement!;
    expect(within(section).getByText("Workshop 2")).toBeTruthy();
    expect(within(section).getByText("Closed")).toBeTruthy();
    expect(within(section).getByRole("link").getAttribute("href")).toBe(
      "/workshop/workshop-2",
    );
  });

  it("says no workshop is open when only closed ones exist", async () => {
    show([workshop(2, { status: "closed" })]);

    expect(await screen.findByText("No workshops open right now")).toBeTruthy();
    expect(screen.getByText("Workshop 2")).toBeTruthy();
  });

  it("thanks the players when every suggestion has been reviewed", async () => {
    show([workshop(1, { summary: { ...SUMMARY, topMods: [] } })]);

    expect(
      await screen.findByText(
        "Every suggestion has been reviewed. Submit a new one!",
      ),
    ).toBeTruthy();
  });

  it("invites the first suggestion on a fresh workshop", async () => {
    show([
      workshop(1, {
        summary: {
          ...SUMMARY,
          topMods: [],
          suggestionCount: 0,
          packModSample: [],
        },
      }),
    ]);

    expect(
      await screen.findByText(
        "No suggestions yet. Be the first to submit one!",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("Already in the pack")).toBeNull();
  });

  it("explains that the workshop is closed when the feature is off", async () => {
    show(fails("FORBIDDEN"));

    expect(
      await screen.findByText("The workshop is closed right now"),
    ).toBeTruthy();
  });

  it("offers a retry when the workshops fail to load", async () => {
    const { user, backend } = show(
      fails("INTERNAL_SERVER_ERROR", "Database down"),
    );
    expect(await screen.findByText("Database down")).toBeTruthy();

    backend.answer("user.workshops.list", [workshop(1)]);
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(
      await screen.findByRole("heading", { name: "Workshop 1" }),
    ).toBeTruthy();
  });
});
