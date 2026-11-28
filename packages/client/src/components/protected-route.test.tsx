import type { ReactNode } from "react";
import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { ProtectedRoute } from "@/components/protected-route";
import { AuthContext, type User } from "@/contexts/auth";
import { ADMIN, PLAYER, renderWith } from "@/test/render";

vi.mock("@/lib/skin-runner", () => ({
  mountSkinRunner: () => ({ destroy: () => undefined }),
}));

function SigningIn({ children }: { children: ReactNode }) {
  return (
    <AuthContext.Provider
      value={{
        user: null,
        loading: true,
        login: vi.fn(),
        logout: vi.fn(),
        logoutAll: vi.fn(),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

function renderGuard(
  user: User | null,
  props: { requiresAdmin?: boolean; promptLogin?: boolean } = {},
) {
  return renderWith(
    <ProtectedRoute {...props}>
      <p>Secret page</p>
    </ProtectedRoute>,
    { user },
  );
}

describe("ProtectedRoute", () => {
  it("waits for the sign-in to finish", () => {
    renderWith(
      <SigningIn>
        <ProtectedRoute>
          <p>Secret page</p>
        </ProtectedRoute>
      </SigningIn>,
    );

    expect(screen.getByRole("status", { name: "Loading..." })).toBeTruthy();
    expect(screen.queryByText("Secret page")).toBeNull();
  });

  it("shows the page to a signed-in player", () => {
    renderGuard(PLAYER);

    expect(screen.getByText("Secret page")).toBeTruthy();
  });

  it("answers a signed-out visitor with not found", () => {
    renderGuard(null);

    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeTruthy();
    expect(screen.queryByText("Secret page")).toBeNull();
  });

  it("asks a signed-out visitor to log in when the page says so", () => {
    renderGuard(null, { promptLogin: true });

    expect(
      screen.getByRole("heading", { name: "Login required" }),
    ).toBeTruthy();
  });

  it("answers a player on an admin page with not found", () => {
    renderGuard(PLAYER, { requiresAdmin: true });

    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeTruthy();
    expect(screen.queryByText("Secret page")).toBeNull();
  });

  it("shows an admin page to an admin", () => {
    renderGuard(ADMIN, { requiresAdmin: true });

    expect(screen.getByText("Secret page")).toBeTruthy();
  });

  it("renders the nested route when it has no children", () => {
    renderWith(
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/settings" element={<p>Settings page</p>} />
        </Route>
      </Routes>,
      { user: PLAYER, path: "/settings" },
    );

    expect(screen.getByText("Settings page")).toBeTruthy();
  });
});
