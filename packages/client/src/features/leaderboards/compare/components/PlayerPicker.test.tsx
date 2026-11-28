import { useState } from "react";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlayerPicker } from "@/features/leaderboards/compare/components/PlayerPicker";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import type { Answers } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";
import type { User } from "@/contexts/auth/types";

type BoardPage = RouterOutput["public"]["leaderboards"]["list"];
type BoardInput = RouterInput["public"]["leaderboards"]["list"];

function page(names: string[], firstRank = 1): BoardPage {
  const items = names.map((minecraftUsername, i) => ({
    rank: firstRank + i,
    minecraftUuid: `00000000-0000-4000-8000-${String(firstRank + i).padStart(12, "0")}`,
    minecraftUsername,
    value: 1000 - i,
  }));
  return {
    items,
    pagination: { page: 0, limit: 7, total: items.length, totalPages: 1 },
    contestedKeys: 0,
    topValue: 1000,
    focus: null,
  };
}

const TOP = page([
  "Alex",
  "Notch",
  "Jeb",
  "Dinnerbone",
  "Grumm",
  "Herobrine",
  "Kingbdogz",
]);

function Picker({
  exclude,
  rivalRank,
  onPick,
}: {
  exclude: (string | null)[];
  rivalRank: number | null;
  onPick: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <PlayerPicker
      open={open}
      onOpenChange={setOpen}
      exclude={exclude}
      rivalRank={rivalRank}
      align="start"
      onPick={onPick}
    >
      <button type="button">Pick a player</button>
    </PlayerPicker>
  );
}

async function openPicker({
  exclude = [null, null],
  rivalRank = null,
  user = null,
  answers = { "public.leaderboards.list": TOP },
}: {
  exclude?: (string | null)[];
  rivalRank?: number | null;
  user?: User | null;
  answers?: Answers;
} = {}) {
  const onPick = vi.fn();
  const rendered = renderWith(
    <Picker exclude={exclude} rivalRank={rivalRank} onPick={onPick} />,
    { user, answers },
  );
  await rendered.user.click(
    screen.getByRole("button", { name: "Pick a player" }),
  );
  return { ...rendered, onPick };
}

function group(heading: string) {
  return screen.getByRole("group", { name: heading });
}

describe("PlayerPicker", () => {
  it("suggests the top players by playtime", async () => {
    const { backend } = await openPicker();

    expect(await screen.findByText("Top players")).toBeTruthy();
    expect(within(group("Top players")).getAllByRole("option")).toHaveLength(6);
    expect(within(group("Top players")).getByText("#1 Playtime")).toBeTruthy();
    expect(backend.inputsOf("public.leaderboards.list")[0]).toEqual({
      board: "playtime",
      page: 0,
      limit: 7,
    });
  });

  it("puts the signed in player first", async () => {
    await openPicker({ user: PLAYER });

    expect(await screen.findByRole("group", { name: "You" })).toBeTruthy();
    expect(within(group("You")).getByText("Steve")).toBeTruthy();
  });

  it("suggests the rivals on the page around the other player's rank", async () => {
    const { backend } = await openPicker({
      rivalRank: 15,
      answers: {
        "public.leaderboards.list": page(
          ["P15", "P16", "P17", "P18", "P19", "P20", "P21"],
          15,
        ),
      },
    });

    expect(await screen.findByText("Closest rivals")).toBeTruthy();
    expect(backend.inputsOf("public.leaderboards.list")[0]).toMatchObject({
      page: 2,
      limit: 7,
    });
  });

  it("leaves out the players already on stage", async () => {
    await openPicker({ user: PLAYER, exclude: ["alex", "Steve"] });

    await screen.findByText("Notch");
    expect(screen.queryByText("Alex")).toBeNull();
    expect(screen.queryByRole("group", { name: "You" })).toBeNull();
    expect(within(group("Top players")).getAllByRole("option")).toHaveLength(6);
  });

  it("searches every player by name", async () => {
    const { user, backend } = await openPicker({
      answers: {
        "public.leaderboards.list": (input: BoardInput) =>
          input.search ? page(["Notch"], 2) : TOP,
      },
    });
    await screen.findByText("Top players");

    await user.type(screen.getByPlaceholderText("Search players"), "not");

    expect(await screen.findByText("Players")).toBeTruthy();
    expect(within(group("Players")).getByText("Notch")).toBeTruthy();
    expect(backend.inputsOf("public.leaderboards.list").slice(-1)[0]).toEqual({
      board: "playtime",
      search: "not",
      limit: 8,
    });
  });

  it("says when no player matches", async () => {
    const { user } = await openPicker({
      answers: {
        "public.leaderboards.list": (input: BoardInput) =>
          input.search ? page([]) : TOP,
      },
    });
    await screen.findByText("Top players");

    await user.type(screen.getByPlaceholderText("Search players"), "zzz");

    expect(await screen.findByText('No player matching "zzz".')).toBeTruthy();
  });

  it("picks a player and closes", async () => {
    const { user, onPick } = await openPicker();

    await user.click(await screen.findByRole("option", { name: /Notch/ }));

    expect(onPick).toHaveBeenCalledWith("Notch");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });

  it("offers a retry when the suggestions fail", async () => {
    let calls = 0;
    const { user } = await openPicker({
      answers: {
        "public.leaderboards.list": () => {
          calls += 1;
          if (calls === 1) throw new Error("down");
          return TOP;
        },
      },
    });

    expect(await screen.findByText("Couldn't load players")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("Top players")).toBeTruthy();
  });
});
