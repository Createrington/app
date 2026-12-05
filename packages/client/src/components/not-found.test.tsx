import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { NotFound } from "@/components/not-found";
import { DEFAULT_PLAYER } from "@/lib/player-hint";
import { PLAYER, renderWith } from "@/test/render";

vi.mock("@/lib/skin-runner", () => ({
  mountSkinRunner: () => ({ destroy: () => undefined }),
}));

function renderNotFound(options: Parameters<typeof renderWith>[1] = {}) {
  return renderWith(
    <Routes>
      <Route path="/" element={<p>Home page</p>} />
      <Route path="*" element={<NotFound />} />
    </Routes>,
    { path: "/no/such/page", ...options },
  );
}

describe("NotFound", () => {
  it("names the path that does not exist", () => {
    renderNotFound();

    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeTruthy();
    expect(screen.getByText("/no/such/page")).toBeTruthy();
  });

  it("takes the visitor home", async () => {
    const { user } = renderNotFound();

    await user.click(screen.getByRole("button", { name: /^Home/ }));

    expect(screen.getByText("Home page")).toBeTruthy();
  });

  it("lets a signed-in player run as their own skin", async () => {
    renderNotFound({ user: PLAYER });

    expect(
      await screen.findByLabelText(
        `Endless runner starring ${PLAYER.minecraftUsername}`,
      ),
    ).toBeTruthy();
  });

  it("runs with the default skin for a visitor", async () => {
    renderNotFound();

    expect(
      await screen.findByLabelText(
        `Endless runner starring ${DEFAULT_PLAYER.username}`,
      ),
    ).toBeTruthy();
  });
});
