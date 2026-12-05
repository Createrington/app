import { useState } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { CreditsPicker } from "@/features/admin/gallery/components/credits-picker";
import type { GalleryCredit } from "@/features/admin/gallery/format";
import { ADMIN, renderWith } from "@/test/render";

type PlayerList = RouterOutput["public"]["players"]["list"];
type PlayerSearch = RouterInput["public"]["players"]["list"];

const AUTHOR_UUID = "11111111-1111-4111-8111-111111111111";

function player(minecraftUsername: string, minecraftUuid: string) {
  return {
    minecraftUuid,
    minecraftUsername,
    online: false,
    lastSeen: "2026-11-27T10:00:00.000Z",
    createdAt: "2026-10-01T10:00:00.000Z",
    currentServerId: null,
  } satisfies PlayerList["items"][number];
}

const PLAYERS = [
  player("Steve", AUTHOR_UUID),
  player("Stella", "22222222-2222-4222-8222-222222222222"),
  player("Stan", "33333333-3333-4333-8333-333333333333"),
];

function search(input: PlayerSearch): PlayerList {
  const items = PLAYERS.filter((entry) =>
    entry.minecraftUsername
      .toLowerCase()
      .includes((input.minecraftUsername ?? "").toLowerCase()),
  );
  return {
    items,
    pagination: { page: 0, limit: 8, total: items.length, totalPages: 1 },
  };
}

function result(name: string) {
  return new RegExp(`^(?!Remove ).*${name}$`);
}

const STAN: GalleryCredit = {
  minecraftUuid: "33333333-3333-4333-8333-333333333333",
  minecraftUsername: "Stan",
  discordId: "300",
};

function Picker({
  initial = [],
  onChange = vi.fn(),
}: {
  initial?: GalleryCredit[];
  onChange?: (credits: GalleryCredit[]) => void;
}) {
  const [credits, setCredits] = useState(initial);
  return (
    <CreditsPicker
      value={credits}
      excludeUuid={AUTHOR_UUID}
      onChange={(next) => {
        onChange(next);
        setCredits(next);
      }}
    />
  );
}

describe("CreditsPicker", () => {
  it("searches players by username and leaves out the author and anyone credited", async () => {
    const { user, backend } = renderWith(<Picker initial={[STAN]} />, {
      user: ADMIN,
      answers: { "public.players.list": search },
    });

    await user.type(
      screen.getByPlaceholderText("Credit another builder by username"),
      "st",
    );

    expect(
      await screen.findByRole("button", { name: result("Stella") }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: result("Steve") })).toBeNull();
    expect(screen.queryByRole("button", { name: result("Stan") })).toBeNull();
    expect(backend.inputsOf("public.players.list")).toEqual([
      { minecraftUsername: "st", limit: 8, page: 0 },
    ]);
  });

  it("credits a picked player and clears the search", async () => {
    const onChange = vi.fn();
    const { user } = renderWith(<Picker onChange={onChange} />, {
      user: ADMIN,
      answers: { "public.players.list": search },
    });
    const input = screen.getByPlaceholderText(
      "Credit another builder by username",
    );

    await user.type(input, "stel");
    await user.click(
      await screen.findByRole("button", { name: result("Stella") }),
    );

    expect(onChange).toHaveBeenCalledWith([
      {
        minecraftUuid: "22222222-2222-4222-8222-222222222222",
        minecraftUsername: "Stella",
        discordId: null,
      },
    ]);
    expect(input).toHaveProperty("value", "");
    expect(screen.getByRole("button", { name: "Remove Stella" })).toBeTruthy();
  });

  it("says when nobody matches the search", async () => {
    const { user } = renderWith(<Picker />, {
      user: ADMIN,
      answers: { "public.players.list": search },
    });

    await user.type(
      screen.getByPlaceholderText("Credit another builder by username"),
      "zed",
    );

    expect(await screen.findByText("No matching players.")).toBeTruthy();
  });

  it("drops a credit with its remove button", async () => {
    const onChange = vi.fn();
    const { user } = renderWith(
      <Picker initial={[STAN]} onChange={onChange} />,
      { user: ADMIN },
    );

    await user.click(screen.getByRole("button", { name: "Remove Stan" }));

    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("stops taking credits at ten players", () => {
    const ten = Array.from({ length: 10 }, (_, index) => ({
      minecraftUuid: `00000000-0000-4000-8000-00000000000${index}`,
      minecraftUsername: `Builder${index}`,
      discordId: null,
    }));
    renderWith(<Picker initial={ten} />, { user: ADMIN });

    expect(screen.getByPlaceholderText("Up to 10 players")).toHaveProperty(
      "disabled",
      true,
    );
  });
});
