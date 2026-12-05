import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { queryClient, trpc, type RouterOutput } from "@/lib/trpc";
import type { RaceMod } from "@/features/workshop/workshop-detail/components/leaderboard";
import { useUpvoteMod } from "@/features/workshop/workshop-detail/hooks/use-upvote-mod";
import { deferred, fails } from "@/test/backend";
import { PLAYER, renderHookWith } from "@/test/render";

type Workshops = RouterOutput["user"]["workshops"];

const STAMP = "2026-11-01T12:00:00.000Z";
const SLUG = "create-season";
const WORKSHOP_ID = 7;

const MOD: RaceMod = {
  status: "pending",
  id: 2,
  note: null,
  createdAt: STAMP,
  required: false,
  project: {
    id: 102,
    categories: [],
    summary: null,
    name: "Steam Rails",
    environment: "both",
    slug: "steam-rails",
    thumbnailUrl: null,
    classId: 6,
    websiteUrl: null,
    primaryAuthor: null,
    downloadCount: 1,
    dateReleased: STAMP,
    allowModDistribution: true,
    environmentSource: null,
  },
  updatedAt: STAMP,
  fileName: null,
  curseforgeProjectId: 102,
  rejectNote: null,
  fileId: null,
  fileReleaseType: null,
  liveInVersion: null,
  workshopId: WORKSHOP_ID,
  rejectReason: null,
  fileChosen: false,
  upvoteCount: 4,
  submitterName: null,
  submitterUuid: null,
  discordThreadUrl: null,
  dependencies: [],
  submittedByMe: false,
};

const GET: Workshops["get"] = {
  workshop: {
    status: "open",
    id: WORKSHOP_ID,
    description: null,
    name: "Create Season",
    createdAt: STAMP,
    slug: SLUG,
    updatedAt: STAMP,
    classId: 6,
    modpackId: 1,
    gameVersion: "1.21.1",
    modLoaderType: 6,
    baseModpackProjectId: null,
    maxModsPerUser: 3,
    maxUpvotesPerUser: 3,
  },
  mods: [MOD],
};

const getKey = trpc.user.workshops.get.queryKey({ slug: SLUG });
const upvotesKey = trpc.user.workshops.myUpvotes.queryKey({
  workshopId: WORKSHOP_ID,
});

function seed(upvotes: Workshops["myUpvotes"]) {
  queryClient.setQueryData(getKey, GET);
  queryClient.setQueryData(upvotesKey, upvotes);
}

function cached() {
  return {
    count: queryClient.getQueryData(getKey)?.mods[0].upvoteCount,
    upvotes: queryClient.getQueryData(upvotesKey),
  };
}

describe("useUpvoteMod", () => {
  it("counts a new upvote and spends a vote before the server answers", async () => {
    const answer = deferred<Workshops["upvoteMod"]>();
    seed({ modIds: [], maxUpvotes: 3, votesRemaining: 3 });
    const { result, backend } = renderHookWith(
      () => useUpvoteMod(SLUG, WORKSHOP_ID),
      {
        user: PLAYER,
        answers: { "user.workshops.upvoteMod": () => answer.promise },
      },
    );

    act(() => result.current.mutate({ workshopModId: 2 }));

    await waitFor(() =>
      expect(cached()).toEqual({
        count: 5,
        upvotes: { modIds: [2], maxUpvotes: 3, votesRemaining: 2 },
      }),
    );
    await waitFor(() =>
      expect(backend.inputsOf("user.workshops.upvoteMod")).toEqual([
        { workshopModId: 2 },
      ]),
    );
    answer.resolve({ upvoted: true, upvoteCount: 5, votesRemaining: 2 });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it("takes back an upvote the player already gave and frees the vote", async () => {
    const answer = deferred<Workshops["upvoteMod"]>();
    seed({ modIds: [2], maxUpvotes: 3, votesRemaining: 3 });
    const { result } = renderHookWith(() => useUpvoteMod(SLUG, WORKSHOP_ID), {
      user: PLAYER,
      answers: { "user.workshops.upvoteMod": () => answer.promise },
    });

    act(() => result.current.mutate({ workshopModId: 2 }));

    await waitFor(() =>
      expect(cached()).toEqual({
        count: 3,
        upvotes: { modIds: [], maxUpvotes: 3, votesRemaining: 3 },
      }),
    );
    answer.resolve({ upvoted: false, upvoteCount: 3, votesRemaining: 3 });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it("puts the counts back and shows the error when the vote fails", async () => {
    seed({ modIds: [], maxUpvotes: 3, votesRemaining: 3 });
    const { result } = renderHookWith(() => useUpvoteMod(SLUG, WORKSHOP_ID), {
      user: PLAYER,
      answers: {
        "user.workshops.upvoteMod": fails(
          "TOO_MANY_REQUESTS",
          "Slow down a little",
        ),
      },
    });

    act(() => result.current.mutate({ workshopModId: 2 }));

    expect(await screen.findByText("Slow down a little")).toBeTruthy();
    expect(cached()).toEqual({
      count: 4,
      upvotes: { modIds: [], maxUpvotes: 3, votesRemaining: 3 },
    });
  });
});
