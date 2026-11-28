import { screen, waitFor, within } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { StatSearch } from "@/features/admin/tools/stat-search/StatSearch";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Compare = RouterOutput["admin"]["players"]["minecraftStats"]["compare"];
type CompareInput =
  RouterInput["admin"]["players"]["minecraftStats"]["compare"];

const RESULTS: Compare = [
  {
    minecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
    minecraftUsername: "Steve",
    values: [64, 0],
  },
  {
    minecraftUuid: "ec561538-f3fd-461d-aff5-086b22154bce",
    minecraftUsername: "Alex",
    values: [3, 12],
  },
];

function valuesPerCategory(value: number) {
  return (input: unknown): Compare =>
    RESULTS.map((result) => ({
      ...result,
      values: (input as CompareInput).categories.map(() => value),
    }));
}

const SEARCH_PLACEHOLDER =
  "Search for an item (e.g. targeting_computer, diamond)...";

function Where() {
  return <p>At {useLocation().pathname}</p>;
}

function renderPage(answers: Answers = {}) {
  return renderWith(
    <>
      <StatSearch />
      <Where />
    </>,
    { user: ADMIN, path: "/admin/tools/stat-search", answers },
  );
}

describe("StatSearch", () => {
  it("asks for an item before searching", () => {
    renderPage();

    expect(
      screen.getByText("Search for an item to compare stats across players"),
    ).toBeTruthy();
  });

  it("suggests items and compares the picked one", async () => {
    const { user, backend } = renderPage({
      "admin.players.minecraftStats.searchItems": [
        "minecraft:diamond",
        "minecraft:diamond_block",
      ],
      "admin.players.minecraftStats.compare": RESULTS,
    });

    await user.type(screen.getByPlaceholderText(SEARCH_PLACEHOLDER), "dia");
    await user.click(
      await screen.findByRole("button", { name: /Diamond Block/ }),
    );

    expect(await screen.findByText("Steve")).toBeTruthy();
    expect(screen.getByText("2 players found")).toBeTruthy();
    expect(
      screen.getByRole("columnheader", { name: "Picked up" }),
    ).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Crafted" })).toBeTruthy();
    expect(
      backend.inputsOf("admin.players.minecraftStats.searchItems"),
    ).toEqual([{ query: "dia" }]);
    expect(backend.inputsOf("admin.players.minecraftStats.compare")).toEqual([
      {
        item: "minecraft:diamond_block",
        categories: ["minecraft:picked_up", "minecraft:crafted"],
        limit: 200,
      },
    ] satisfies CompareInput[]);
  });

  it("compares a typed item on enter", async () => {
    const { user, backend } = renderPage({
      "admin.players.minecraftStats.searchItems": [],
      "admin.players.minecraftStats.compare": RESULTS,
    });

    await user.type(
      screen.getByPlaceholderText(SEARCH_PLACEHOLDER),
      "  minecraft:stick {Enter}",
    );

    expect(await screen.findByText("Alex")).toBeTruthy();
    expect(
      backend.inputsOf("admin.players.minecraftStats.compare")[0],
    ).toMatchObject({ item: "minecraft:stick" });
  });

  it("clears the typed item", async () => {
    const { user } = renderPage({
      "admin.players.minecraftStats.searchItems": [],
    });
    const input = screen.getByPlaceholderText(SEARCH_PLACEHOLDER);

    await user.type(input, "stick");
    await user.click(screen.getByRole("button", { name: "Clear item" }));

    expect(input).toHaveProperty("value", "");
  });

  it("adds and removes categories but always keeps one", async () => {
    const { user, backend } = renderPage({
      "admin.players.minecraftStats.searchItems": [],
      "admin.players.minecraftStats.compare": valuesPerCategory(5),
    });
    await user.type(
      screen.getByPlaceholderText(SEARCH_PLACEHOLDER),
      "minecraft:stick{Enter}",
    );
    await screen.findByText("Steve");

    await user.click(screen.getByRole("button", { name: "Picked up" }));
    await user.click(screen.getByRole("button", { name: "Crafted" }));

    await waitFor(() =>
      expect(
        backend.inputsOf("admin.players.minecraftStats.compare"),
      ).toContainEqual({
        item: "minecraft:stick",
        categories: ["minecraft:crafted"],
        limit: 200,
      } satisfies CompareInput),
    );
    expect(screen.getByRole("columnheader", { name: "Crafted" })).toBeTruthy();
  });

  it("writes distances in metres and kilometres", async () => {
    const { user } = renderPage({
      "admin.players.minecraftStats.searchItems": [],
      "admin.players.minecraftStats.compare": valuesPerCategory(250_000),
    });

    await user.click(screen.getByRole("button", { name: "General" }));
    await user.type(
      screen.getByPlaceholderText(SEARCH_PLACEHOLDER),
      "minecraft:walk_one_cm{Enter}",
    );

    expect((await screen.findAllByText("2.5 km")).length).toBeGreaterThan(0);
  });

  it("says when no player has the item", async () => {
    const { user } = renderPage({
      "admin.players.minecraftStats.searchItems": [],
      "admin.players.minecraftStats.compare": [],
    });

    await user.type(
      screen.getByPlaceholderText(SEARCH_PLACEHOLDER),
      "minecraft:bedrock{Enter}",
    );

    expect(
      await screen.findByText("No players found with this item"),
    ).toBeTruthy();
  });

  it("offers a retry when the comparison fails", async () => {
    const { user } = renderPage({
      "admin.players.minecraftStats.searchItems": [],
      "admin.players.minecraftStats.compare": fails(
        "INTERNAL_SERVER_ERROR",
        "boom",
      ),
    });

    await user.type(
      screen.getByPlaceholderText(SEARCH_PLACEHOLDER),
      "minecraft:stick{Enter}",
    );

    expect(await screen.findByText("boom")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
  });

  it("opens a player from the results", async () => {
    const { user } = renderPage({
      "admin.players.minecraftStats.searchItems": [],
      "admin.players.minecraftStats.compare": RESULTS,
    });
    await user.type(
      screen.getByPlaceholderText(SEARCH_PLACEHOLDER),
      "minecraft:stick{Enter}",
    );

    const row = (await screen.findByText("Alex")).closest("tr") as HTMLElement;
    await user.click(within(row).getByText("Alex"));

    expect(
      screen.getByText(`At /admin/players/${RESULTS[1].minecraftUuid}`),
    ).toBeTruthy();
  });
});
