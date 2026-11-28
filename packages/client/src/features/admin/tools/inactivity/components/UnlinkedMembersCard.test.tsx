import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { UnlinkedMembersCard } from "@/features/admin/tools/inactivity/components/UnlinkedMembersCard";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Members = RouterOutput["admin"]["inactivity"]["unlinked"]["list"];
type Member = Members["items"][number];

const MEMBER: Member = {
  discordId: "100000000000000042",
  username: "builder42",
  displayName: "Builder",
  joinedAt: "2026-11-01T10:00:00.000Z",
};

function membersOf(items: Member[], lastRefreshedAt: string | null): Members {
  return {
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
    lastRefreshedAt,
  };
}

function renderCard(answers: Answers = {}) {
  return renderWith(<UnlinkedMembersCard />, {
    user: ADMIN,
    answers: {
      "admin.inactivity.unlinked.list": membersOf(
        [MEMBER],
        "2026-11-27T10:00:00.000Z",
      ),
      ...answers,
    },
  });
}

describe("UnlinkedMembersCard", () => {
  it("lists Discord members that have no player record", async () => {
    renderCard();

    expect(await screen.findByText("Builder")).toBeTruthy();
    expect(screen.getByText("@builder42")).toBeTruthy();
    expect(screen.getByText(/^Last refreshed /)).toBeTruthy();
  });

  it("asks for a refresh before the cache has been filled", async () => {
    renderCard({ "admin.inactivity.unlinked.list": membersOf([], null) });

    expect(
      await screen.findByText("Click Refresh to populate the cache"),
    ).toBeTruthy();
    expect(screen.getByText("Cache not yet populated")).toBeTruthy();
  });

  it("refreshes the cache and reports the count", async () => {
    const { user } = renderCard({
      "admin.inactivity.unlinked.refresh": { count: 4 },
    });
    await screen.findByText("Builder");

    await user.click(screen.getByRole("button", { name: "Refresh" }));

    expect(
      await screen.findByText("Cache refreshed: 4 member(s)"),
    ).toBeTruthy();
  });

  it("reports a failed refresh", async () => {
    const { user } = renderCard({
      "admin.inactivity.unlinked.refresh": fails(
        "SERVICE_UNAVAILABLE",
        "Discord is unreachable",
      ),
    });
    await screen.findByText("Builder");

    await user.click(screen.getByRole("button", { name: "Refresh" }));

    expect(await screen.findByText("Discord is unreachable")).toBeTruthy();
  });

  it("searches by name", async () => {
    const { user, backend } = renderCard();
    await screen.findByText("Builder");

    await user.type(
      screen.getByPlaceholderText("Search by name or username..."),
      " build ",
    );

    await waitFor(() =>
      expect(backend.inputsOf("admin.inactivity.unlinked.list")).toContainEqual(
        {
          search: "build",
          page: 0,
          limit: 20,
        } satisfies RouterInput["admin"]["inactivity"]["unlinked"]["list"],
      ),
    );
  });
});
