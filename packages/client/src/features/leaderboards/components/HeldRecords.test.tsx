import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HeldRecords } from "@/features/leaderboards/components/HeldRecords";
import type { RouterOutput } from "@/lib/trpc";
import { renderWith, type RenderOptions } from "@/test/render";

type Records = RouterOutput["public"]["leaderboards"]["recordsHeld"];

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

function record(item: string, value: number, runnerUp: number) {
  return { category: "minecraft:mined", item, value, holders: 5, runnerUp };
}

function renderRecords(records: Records | (() => Records)) {
  const onPick = vi.fn();
  const options: RenderOptions = {
    answers: { "public.leaderboards.recordsHeld": records },
  };
  const rendered = renderWith(
    <HeldRecords minecraftUuid={UUID} onPick={onPick} />,
    options,
  );
  return { ...rendered, onPick };
}

describe("HeldRecords", () => {
  it("lists each record with its lead over the runner up", async () => {
    const { backend } = renderRecords([
      record("minecraft:diamond_ore", 342, 300),
    ]);

    expect(await screen.findByText("Diamond Ore")).toBeTruthy();
    expect(screen.getByText("342")).toBeTruthy();
    expect(screen.getByText("+42 ahead")).toBeTruthy();
    expect(backend.inputsOf("public.leaderboards.recordsHeld")[0]).toEqual({
      minecraftUuid: UUID,
    });
  });

  it("calls a shared record a tie", async () => {
    renderRecords([record("minecraft:stone", 50, 50)]);

    expect(await screen.findByText("Tied")).toBeTruthy();
  });

  it("names the mod a record comes from", async () => {
    renderRecords([record("create:zinc_ore", 9, 1)]);

    expect(await screen.findByText("Mined · Create")).toBeTruthy();
  });

  it("picks the stat of a record", async () => {
    const { user, onPick } = renderRecords([
      record("minecraft:diamond_ore", 342, 300),
    ]);

    await user.click(
      await screen.findByRole("button", { name: /Diamond Ore/ }),
    );

    expect(onPick).toHaveBeenCalledWith({
      category: "minecraft:mined",
      item: "minecraft:diamond_ore",
    });
  });

  it("says when the player holds no record", async () => {
    renderRecords([]);

    expect(
      await screen.findByText("No contested records right now."),
    ).toBeTruthy();
  });

  it("shows twelve records until asked for all", async () => {
    const records = Array.from({ length: 15 }, (_, i) =>
      record(`minecraft:block_${i}`, 100 + i, 1),
    );
    const { user } = renderRecords(records);

    expect(await screen.findByText("Block 0")).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(12);
    await user.click(
      screen.getByRole("button", { name: "Show all 15 records" }),
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(15);

    await user.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(12);
  });

  it("offers a retry when the records fail to load", async () => {
    let calls = 0;
    const { user } = renderRecords(() => {
      calls += 1;
      if (calls === 1) throw new Error("down");
      return [record("minecraft:diamond_ore", 342, 300)];
    });

    expect(await screen.findByText("Couldn't load the records.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("Diamond Ore")).toBeTruthy();
  });
});
