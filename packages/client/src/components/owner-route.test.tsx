import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OwnerRoute } from "@/components/owner-route";
import { deferred, fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";
import type { RouterOutput } from "@/lib/trpc";

vi.mock("@/lib/skin-runner", () => ({
  mountSkinRunner: () => ({ destroy: () => undefined }),
}));

type Account = RouterOutput["user"]["account"]["me"];

function accountOf(isOwner: boolean): Account {
  return {
    discordId: ADMIN.discordId,
    discordUsername: ADMIN.username,
    discordAvatar: null,
    minecraftUuid: ADMIN.minecraftUuid,
    minecraftUsername: ADMIN.minecraftUsername,
    role: ADMIN.role,
    isOwner,
    createdAt: "2025-01-01T00:00:00.000Z",
  };
}

function renderGuard(options: Parameters<typeof renderWith>[1]) {
  return renderWith(
    <OwnerRoute>
      <p>Owner page</p>
    </OwnerRoute>,
    options,
  );
}

describe("OwnerRoute", () => {
  it("waits for the account before deciding", async () => {
    const account = deferred<Account>();
    const { backend } = renderGuard({
      user: ADMIN,
      answers: { "user.account.me": account.promise },
    });

    expect(screen.getByRole("status", { name: "Loading..." })).toBeTruthy();
    expect(screen.queryByText("Owner page")).toBeNull();
    await waitFor(() => expect(backend.routes()).toContain("user.account.me"));
    account.resolve(accountOf(true));
    expect(await screen.findByText("Owner page")).toBeTruthy();
  });

  it("shows the page to the owner", async () => {
    renderGuard({
      user: ADMIN,
      answers: { "user.account.me": accountOf(true) },
    });

    expect(await screen.findByText("Owner page")).toBeTruthy();
  });

  it("answers an admin who is not the owner with not found", async () => {
    renderGuard({
      user: ADMIN,
      answers: { "user.account.me": accountOf(false) },
    });

    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeTruthy();
    expect(screen.queryByText("Owner page")).toBeNull();
  });

  it("answers with not found when the account cannot be loaded", async () => {
    renderGuard({
      user: ADMIN,
      answers: { "user.account.me": fails("INTERNAL_SERVER_ERROR") },
    });

    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeTruthy();
  });

  it("answers a signed-out visitor with not found without asking for an account", () => {
    const { backend } = renderGuard({ user: null });

    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });
});
