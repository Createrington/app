import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlayerLabel } from "@/components/player-label";
import { deferred, fails } from "@/test/backend";
import { ADMIN, PLAYER, renderWith } from "@/test/render";
import type { RouterInput, RouterOutput } from "@/lib/trpc";

type Resolved = RouterOutput["public"]["players"]["resolveUsername"];
type ResolveInput = RouterInput["public"]["players"]["resolveUsername"];

const UUID = "0f6e1d2c-3b4a-4958-8776-5a4b3c2d1e0f";

describe("PlayerLabel", () => {
  it("shows the name without a link to a player", () => {
    renderWith(<PlayerLabel uuid={UUID} name="Steve" />, { user: PLAYER });

    expect(screen.getByText("Steve")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("links an admin to the player's page", () => {
    renderWith(<PlayerLabel uuid={UUID} name="Steve" />, { user: ADMIN });

    expect(
      screen.getByRole("link", { name: /Steve/ }).getAttribute("href"),
    ).toBe(`/admin/players/${UUID}`);
  });

  it("links an admin through the player id when there is no uuid", () => {
    renderWith(<PlayerLabel name="Steve" playerId="100000000000000001" />, {
      user: ADMIN,
    });

    expect(
      screen.getByRole("link", { name: /Steve/ }).getAttribute("href"),
    ).toBe("/admin/players/100000000000000001");
  });

  it("does not link an admin when the label is told not to", () => {
    renderWith(<PlayerLabel uuid={UUID} name="Steve" linkable={false} />, {
      user: ADMIN,
    });

    expect(screen.queryByRole("link")).toBeNull();
  });

  it("says when the player has no Minecraft account", () => {
    renderWith(<PlayerLabel playerId="100000000000000001" />, {
      user: PLAYER,
    });

    expect(screen.getByText("No Minecraft link")).toBeTruthy();
  });

  it("looks up a uuid that has no name yet when it is clicked", async () => {
    const { user, backend } = renderWith(
      <PlayerLabel uuid={UUID} name={UUID} />,
      {
        user: ADMIN,
        answers: {
          "public.players.resolveUsername": {
            username: "Herobrine",
          } satisfies Resolved,
        },
      },
    );

    expect(backend.routes()).toEqual([]);
    expect(screen.queryByRole("link")).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Resolve UUID to username" }),
    );

    expect(await screen.findByText("Herobrine")).toBeTruthy();
    expect(backend.inputsOf("public.players.resolveUsername")).toEqual([
      { uuid: UUID } satisfies ResolveInput,
    ]);
  });

  it("holds the lookup button while it is looking", async () => {
    const lookup = deferred<Resolved>();
    const { user } = renderWith(<PlayerLabel uuid={UUID} name={UUID} />, {
      answers: { "public.players.resolveUsername": lookup.promise },
    });

    await user.click(
      screen.getByRole("button", { name: "Resolve UUID to username" }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole<HTMLButtonElement>("button", {
          name: "Resolve UUID to username",
        }).disabled,
      ).toBe(true),
    );
    lookup.resolve({ username: "Herobrine" });
    expect(await screen.findByText("Herobrine")).toBeTruthy();
  });

  it("says when the uuid has no Mojang profile", async () => {
    const { user } = renderWith(<PlayerLabel uuid={UUID} name={UUID} />, {
      answers: {
        "public.players.resolveUsername": { username: null } satisfies Resolved,
      },
    });

    await user.click(
      screen.getByRole("button", { name: "Resolve UUID to username" }),
    );

    expect(await screen.findByText("(no Mojang profile)")).toBeTruthy();
  });

  it("offers to retry a failed lookup and resolves on the second try", async () => {
    let attempts = 0;
    const { user } = renderWith(<PlayerLabel uuid={UUID} name={UUID} />, {
      answers: {
        "public.players.resolveUsername": () => {
          attempts += 1;
          return attempts === 1
            ? fails("SERVICE_UNAVAILABLE")
            : ({ username: "Herobrine" } satisfies Resolved);
        },
      },
    });

    await user.click(
      screen.getByRole("button", { name: "Resolve UUID to username" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Retry username lookup" }),
    );

    expect(await screen.findByText("Herobrine")).toBeTruthy();
    expect(attempts).toBe(2);
  });
});
