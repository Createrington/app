import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  StatPicker,
  type Stat,
} from "@/features/leaderboards/components/StatPicker";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { renderWith, type RenderOptions } from "@/test/render";

type Results = RouterOutput["public"]["leaderboards"]["searchStats"];
type SearchInput = RouterInput["public"]["leaderboards"]["searchStats"];

const RESULTS: Results = [
  { category: "minecraft:mined", item: "minecraft:diamond_ore", holders: 42 },
  { category: "minecraft:mined", item: "create:zinc_ore", holders: 1 },
];

function renderPicker(value: Stat | null = null, options: RenderOptions = {}) {
  const onChange = vi.fn();
  const rendered = renderWith(
    <StatPicker value={value} onChange={onChange} />,
    options,
  );
  return { ...rendered, onChange };
}

async function search(
  user: ReturnType<typeof renderWith>["user"],
  text: string,
) {
  await user.click(screen.getByRole("combobox"));
  await user.type(
    await screen.findByPlaceholderText("Diamond ore, jumps, zombie…"),
    text,
  );
}

describe("StatPicker", () => {
  it("reads all records until a stat is picked", () => {
    renderPicker();

    expect(screen.getByRole("combobox").textContent).toContain("All records");
  });

  it("names the picked stat and its category", () => {
    renderPicker({
      category: "minecraft:mined",
      item: "minecraft:diamond_ore",
    });

    expect(screen.getByRole("combobox").textContent).toContain(
      "Diamond Ore · Mined",
    );
  });

  it("asks for at least two characters before searching", async () => {
    const { user, backend } = renderPicker();

    await search(user, "d");

    expect(
      await screen.findByText("Search any stat to rank every player on it."),
    ).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });

  it("lists matching stats with how many players hold them", async () => {
    const { user, backend } = renderPicker(null, {
      answers: { "public.leaderboards.searchStats": RESULTS },
    });

    await search(user, " dia ");

    expect(await screen.findByText("Diamond Ore")).toBeTruthy();
    expect(screen.getByText("42 players")).toBeTruthy();
    expect(screen.getByText("Mined · Create")).toBeTruthy();
    expect(screen.getByText("1 player")).toBeTruthy();
    expect(
      backend
        .inputsOf("public.leaderboards.searchStats")
        .slice(-1)[0] as SearchInput,
    ).toEqual({ query: "dia" });
  });

  it("picks a stat and closes", async () => {
    const { user, onChange } = renderPicker(null, {
      answers: { "public.leaderboards.searchStats": RESULTS },
    });

    await search(user, "diamond");
    await user.click(
      await screen.findByRole("option", { name: /Diamond Ore/ }),
    );

    expect(onChange).toHaveBeenCalledWith(RESULTS[0]);
    expect(screen.getByRole("combobox").getAttribute("aria-expanded")).toBe(
      "false",
    );
  });

  it("says when no stat matches", async () => {
    const { user } = renderPicker(null, {
      answers: { "public.leaderboards.searchStats": [] },
    });

    await search(user, "qqq");

    expect(await screen.findByText('No stat matching "qqq".')).toBeTruthy();
  });

  it("offers a retry when the search fails", async () => {
    let calls = 0;
    const { user } = renderPicker(null, {
      answers: {
        "public.leaderboards.searchStats": () => {
          calls += 1;
          if (calls === 1) throw new Error("down");
          return RESULTS;
        },
      },
    });

    await search(user, "diamond");
    expect(await screen.findByText("Couldn't search the stats")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("Diamond Ore")).toBeTruthy();
  });

  it("clears the picked stat", async () => {
    const { user, onChange } = renderPicker({
      category: "minecraft:mined",
      item: "minecraft:diamond_ore",
    });

    await user.click(
      screen.getByRole("button", { name: "Back to all records" }),
    );

    expect(onChange).toHaveBeenCalledWith(null);
  });
});
