import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EveryStat } from "@/features/leaderboards/compare/components/EveryStat";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import type { Answer } from "@/test/backend";
import { renderWith } from "@/test/render";

type Page = RouterOutput["public"]["leaderboards"]["headToHead"];
type Input = RouterInput["public"]["leaderboards"]["headToHead"];

const FIRST = "8667ba71-b85a-4004-af54-457a9734eed7";
const SECOND = "ec561538-f3fd-461d-aff5-086b22154bce";

function stats(count: number, total = count): Page {
  return {
    items: Array.from({ length: count }, (_, i) => ({
      category: "minecraft:mined",
      item: `minecraft:block_${i}`,
      first: 100 + i,
      second: 50,
    })),
    pagination: {
      page: 0,
      limit: count,
      total,
      totalPages: Math.ceil(total / Math.max(count, 1)),
    },
  };
}

function renderStats(answer: Answer) {
  return renderWith(<EveryStat first={FIRST} second={SECOND} />, {
    answers: { "public.leaderboards.headToHead": answer },
  });
}

describe("EveryStat", () => {
  it("lines up both players' totals per stat, biggest gap first", async () => {
    const { backend } = renderStats({
      items: [
        {
          category: "minecraft:mined",
          item: "create:zinc_ore",
          first: 1200,
          second: 3,
        },
      ],
      pagination: { page: 0, limit: 10, total: 1, totalPages: 1 },
    });

    expect(await screen.findByText("Zinc Ore")).toBeTruthy();
    expect(screen.getByText(/Mined · Create/)).toBeTruthy();
    expect(screen.getByText("1,200")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    expect(backend.inputsOf("public.leaderboards.headToHead")[0]).toEqual({
      first: FIRST,
      second: SECOND,
      sort: "gap",
      limit: 10,
    });
  });

  it("sorts by the most combined total", async () => {
    const { user, backend } = renderStats(stats(2));
    await screen.findByText("Block 0");

    await user.click(screen.getByRole("tab", { name: "Most total" }));

    await waitFor(() =>
      expect(
        (
          backend
            .inputsOf("public.leaderboards.headToHead")
            .slice(-1)[0] as Input
        ).sort,
      ).toBe("total"),
    );
  });

  it("searches the stats", async () => {
    const { user, backend } = renderStats((input: Input) =>
      input.search ? stats(1) : stats(3),
    );
    await screen.findByText("Block 2");

    await user.type(
      screen.getByRole("textbox", { name: "Search stats" }),
      " diamond ",
    );

    await waitFor(() =>
      expect(
        backend.inputsOf("public.leaderboards.headToHead").slice(-1)[0],
      ).toMatchObject({ search: "diamond", limit: 10 }),
    );
  });

  it("shows ten more stats at a time", async () => {
    const { user, backend } = renderStats((input: Input) =>
      stats(input.limit ?? 10, 25),
    );
    await screen.findByText("Block 9");

    await user.click(screen.getByRole("button", { name: "Show more" }));

    expect(await screen.findByText("Block 19")).toBeTruthy();
    expect(
      (backend.inputsOf("public.leaderboards.headToHead").slice(-1)[0] as Input)
        .limit,
    ).toBe(20);
  });

  it("stops offering more once every stat is shown", async () => {
    renderStats(stats(4, 4));

    await screen.findByText("Block 3");
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("never asks for more than fifty stats", async () => {
    const { user, backend } = renderStats((input: Input) =>
      stats(input.limit ?? 10, 500),
    );

    for (const shown of [9, 19, 29, 39]) {
      await screen.findByText(`Block ${shown}`);
      await user.click(screen.getByRole("button", { name: "Show more" }));
    }
    await screen.findByText("Block 49");

    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
    expect(
      (backend.inputsOf("public.leaderboards.headToHead").slice(-1)[0] as Input)
        .limit,
    ).toBe(50);
  });

  it("says when neither player has any stat", async () => {
    renderStats(stats(0));

    expect(
      await screen.findByText("Neither player has any stats yet."),
    ).toBeTruthy();
  });

  it("says when no stat matches the search", async () => {
    const { user } = renderStats((input: Input) =>
      input.search ? stats(0) : stats(2),
    );
    await screen.findByText("Block 0");

    await user.type(
      screen.getByRole("textbox", { name: "Search stats" }),
      "qq",
    );

    expect(
      await screen.findByText('Neither player has a stat matching "qq".'),
    ).toBeTruthy();
  });

  it("offers a retry when the stats fail to load", async () => {
    let calls = 0;
    const { user } = renderStats(() => {
      calls += 1;
      if (calls === 1) throw new Error("down");
      return stats(1);
    });

    expect(await screen.findByText("Couldn't load the stats.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("Block 0")).toBeTruthy();
  });
});
