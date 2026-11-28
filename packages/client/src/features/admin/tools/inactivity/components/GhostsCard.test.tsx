import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GhostsCard } from "@/features/admin/tools/inactivity/components/GhostsCard";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { deferred, fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Ghosts = RouterOutput["admin"]["inactivity"]["ghosts"]["list"];
type Ghost = Ghosts["items"][number];
type Verified = RouterOutput["admin"]["inactivity"]["ghosts"]["verify"];

const GHOST: Ghost = {
  discordId: "100000000000000009",
  minecraftUuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  minecraftUsername: "Steve",
  playerCreatedAt: "2026-01-01T10:00:00.000Z",
  playerLastSeen: "2026-09-01T10:00:00.000Z",
};

const REFRESHED_AT = "2026-11-27T10:00:00.000Z";

function ghostsOf(items: Ghost[], lastRefreshedAt: string | null): Ghosts {
  return {
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
    lastRefreshedAt,
  };
}

function renderCard(answers: Answers = {}, canMutate = true) {
  return renderWith(<GhostsCard canMutate={canMutate} />, {
    user: ADMIN,
    answers: {
      "admin.inactivity.ghosts.capabilities": {
        canMutate,
        lastRefreshedAt: REFRESHED_AT,
      },
      "admin.inactivity.ghosts.list": ghostsOf([GHOST], REFRESHED_AT),
      ...answers,
    },
  });
}

async function openRemove(user: ReturnType<typeof renderCard>["user"]) {
  await screen.findByText("Steve");
  await user.click(screen.getByRole("button", { name: "Remove now" }));
  return screen.findByRole("alertdialog");
}

describe("GhostsCard", () => {
  it("asks for a refresh before the cache has been filled", async () => {
    renderCard({
      "admin.inactivity.ghosts.capabilities": {
        canMutate: true,
        lastRefreshedAt: null,
      },
      "admin.inactivity.ghosts.list": ghostsOf([], null),
    });

    expect(
      await screen.findByText("Click Refresh to populate the cache"),
    ).toBeTruthy();
    expect(screen.getByText("Cache not yet populated")).toBeTruthy();
  });

  it("says when the filled cache holds no ghost", async () => {
    renderCard({ "admin.inactivity.ghosts.list": ghostsOf([], REFRESHED_AT) });

    expect(
      await screen.findByText("No ghost members in the cache"),
    ).toBeTruthy();
    expect(screen.getByText(/^Last refreshed /)).toBeTruthy();
  });

  it("refreshes the cache and reports the count", async () => {
    const { user, backend } = renderCard({
      "admin.inactivity.ghosts.refresh": { count: 3 },
    });
    await screen.findByText("Steve");

    await user.click(screen.getByRole("button", { name: "Refresh" }));

    expect(await screen.findByText("Cache refreshed: 3 ghost(s)")).toBeTruthy();
    expect(backend.routes()).toContain("admin.inactivity.ghosts.refresh");
  });

  it("checks Discord before allowing the removal", async () => {
    const check = deferred<Verified>();
    const { user, backend } = renderCard({
      "admin.inactivity.ghosts.verify": () => check.promise,
      "admin.inactivity.ghosts.delete": undefined,
    });

    const dialog = await openRemove(user);
    expect(
      await within(dialog).findByText("Checking Discord membership..."),
    ).toBeTruthy();
    await user.type(
      within(dialog).getByRole("textbox", { name: "Type REMOVE to confirm" }),
      "REMOVE",
    );
    const confirm = within(dialog).getByRole("button", {
      name: "Remove Ghost",
    });
    expect(confirm).toHaveProperty("disabled", true);

    check.resolve({ ghost: GHOST, stillGone: true, evicted: false });
    expect(
      await within(dialog).findByText("User is still missing from Discord"),
    ).toBeTruthy();
    await waitFor(() => expect(confirm).toHaveProperty("disabled", false));
    await user.click(confirm);

    expect(await screen.findByText("Ghost member removed")).toBeTruthy();
    expect(backend.inputsOf("admin.inactivity.ghosts.verify")).toEqual([
      { discordId: GHOST.discordId },
    ] satisfies RouterInput["admin"]["inactivity"]["ghosts"]["verify"][]);
    expect(backend.inputsOf("admin.inactivity.ghosts.delete")).toEqual([
      { discordId: GHOST.discordId },
    ]);
  });

  it("blocks the removal when the player has rejoined", async () => {
    const { user } = renderCard({
      "admin.inactivity.ghosts.verify": {
        ghost: null,
        stillGone: false,
        evicted: true,
      } satisfies Verified,
    });

    const dialog = await openRemove(user);

    expect(
      await within(dialog).findByText("User has rejoined Discord"),
    ).toBeTruthy();
    await user.type(
      within(dialog).getByRole("textbox", { name: "Type REMOVE to confirm" }),
      "REMOVE",
    );
    expect(
      within(dialog).getByRole("button", { name: "Remove Ghost" }),
    ).toHaveProperty("disabled", true);
  });

  it("blocks the removal when Discord cannot be checked", async () => {
    const { user } = renderCard({
      "admin.inactivity.ghosts.verify": fails(
        "SERVICE_UNAVAILABLE",
        "Discord is unreachable",
      ),
    });

    const dialog = await openRemove(user);

    expect(
      await within(dialog).findByText("Could not verify Discord membership"),
    ).toBeTruthy();
    expect(within(dialog).getByText(/Discord is unreachable/)).toBeTruthy();
  });

  it("keeps removal off outside production", async () => {
    renderCard({}, false);

    await screen.findByText("Steve");
    expect(
      screen.getByRole("button", {
        name: "Only available on the production deployment",
      }),
    ).toHaveProperty("disabled", true);
  });
});
