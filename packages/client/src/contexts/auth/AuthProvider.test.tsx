import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuthProvider, useAuth } from "@/contexts/auth";
import { fails } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

function Who() {
  const { user, loading, logout } = useAuth();
  if (loading) return <p>Loading</p>;
  return (
    <div>
      <p>{user ? `Signed in as ${user.minecraftUsername}` : "Signed out"}</p>
      <button onClick={() => void logout()}>Log out</button>
    </div>
  );
}

const SESSION = {
  success: true,
  data: { accessToken: "header.e30.signature", user: PLAYER },
};

describe("AuthProvider", () => {
  it("signs the player in from the refresh cookie on load", async () => {
    renderWith(
      <AuthProvider>
        <Who />
      </AuthProvider>,
      { answers: { "POST /api/auth/refresh": SESSION } },
    );

    expect(await screen.findByText("Signed in as Steve")).toBeTruthy();
  });

  it("stays signed out when the refresh is refused", async () => {
    renderWith(
      <AuthProvider>
        <Who />
      </AuthProvider>,
      { answers: { "POST /api/auth/refresh": fails("UNAUTHORIZED") } },
    );

    expect(await screen.findByText("Signed out")).toBeTruthy();
  });

  it("forgets the player on log out even when the server fails", async () => {
    const { user, backend } = renderWith(
      <AuthProvider>
        <Who />
      </AuthProvider>,
      {
        answers: {
          "POST /api/auth/refresh": SESSION,
          "POST /api/auth/logout": fails("BAD_REQUEST"),
        },
      },
    );
    await screen.findByText("Signed in as Steve");

    await act(() =>
      user.click(screen.getByRole("button", { name: "Log out" })),
    );

    await waitFor(() => expect(screen.getByText("Signed out")).toBeTruthy());
    expect(backend.routes()).toContain("POST /api/auth/logout");
  });
});
