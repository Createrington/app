import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthSession, DiscordAuthUrl } from "@createrington/shared/auth";
import { AuthProvider, useAuth } from "@/contexts/auth";
import { PLAYER_HINT_KEY } from "@/lib/playerHint";
import {
  getAccessToken,
  SESSION_EXPIRED_EVENT,
} from "@/services/auth/token-manager";
import { fails } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

function Who() {
  const { user, loading, login, logout, logoutAll } = useAuth();
  if (loading) return <p>Loading</p>;
  return (
    <div>
      <p>{user ? `Signed in as ${user.minecraftUsername}` : "Signed out"}</p>
      <button onClick={() => void login()}>Log in</button>
      <button onClick={() => void logout()}>Log out</button>
      <button onClick={() => void logoutAll().catch(() => undefined)}>
        Log out everywhere
      </button>
    </div>
  );
}

function tokenLasting(seconds: number): string {
  const payload = btoa(JSON.stringify({ iat: 1000, exp: 1000 + seconds }))
    .replace(/=+$/, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `header.${payload}.signature`;
}

function sessionWith(accessToken = "header.e30.signature") {
  const data: AuthSession = { accessToken, user: PLAYER };
  return { success: true, data };
}

const SESSION = sessionWith();

function renderAuth(answers: Record<string, unknown>) {
  return renderWith(
    <AuthProvider>
      <Who />
    </AuthProvider>,
    { answers },
  );
}

function renderAuthAsInApp(answers: Record<string, unknown>) {
  return renderWith(
    <AuthProvider>
      <Who />
    </AuthProvider>,
    { answers },
  );
}

describe("AuthProvider", () => {
  afterEach(() => {
    vi.useRealTimers();
    window.history.replaceState({}, "", "/");
  });

  it("signs the player in from the refresh cookie on load", async () => {
    renderAuth({ "POST /api/auth/refresh": SESSION });

    expect(await screen.findByText("Signed in as Steve")).toBeTruthy();
    expect(getAccessToken()).toBe(SESSION.data.accessToken);
  });

  it("stays signed out when the refresh is refused", async () => {
    renderAuth({ "POST /api/auth/refresh": fails("UNAUTHORIZED") });

    expect(await screen.findByText("Signed out")).toBeTruthy();
  });

  it("remembers who played last so the maintenance page can show their skin", async () => {
    renderAuth({ "POST /api/auth/refresh": SESSION });
    await screen.findByText("Signed in as Steve");

    expect(JSON.parse(localStorage.getItem(PLAYER_HINT_KEY) ?? "null")).toEqual(
      {
        uuid: PLAYER.minecraftUuid,
        username: PLAYER.minecraftUsername,
      },
    );
  });

  it("forgets the player on log out even when the server fails", async () => {
    const { user, backend } = renderAuth({
      "POST /api/auth/refresh": SESSION,
      "POST /api/auth/logout": fails("BAD_REQUEST"),
    });
    await screen.findByText("Signed in as Steve");

    await act(() =>
      user.click(screen.getByRole("button", { name: "Log out" })),
    );

    await waitFor(() => expect(screen.getByText("Signed out")).toBeTruthy());
    expect(backend.routes()).toContain("POST /api/auth/logout");
    expect(getAccessToken()).toBeNull();
    expect(localStorage.getItem(PLAYER_HINT_KEY)).toBeNull();
  });

  it("signs out of every session", async () => {
    const { user, backend } = renderAuth({
      "POST /api/auth/refresh": SESSION,
      "POST /api/auth/logout-all": undefined,
    });
    await screen.findByText("Signed in as Steve");

    await user.click(
      screen.getByRole("button", { name: "Log out everywhere" }),
    );

    expect(await screen.findByText("Signed out")).toBeTruthy();
    expect(backend.routes()).toContain("POST /api/auth/logout-all");
  });

  it("stays signed in and says so when signing out everywhere fails", async () => {
    const { user } = renderAuth({
      "POST /api/auth/refresh": SESSION,
      "POST /api/auth/logout-all": fails("INTERNAL_SERVER_ERROR"),
    });
    await screen.findByText("Signed in as Steve");

    await user.click(
      screen.getByRole("button", { name: "Log out everywhere" }),
    );

    expect(
      await screen.findByText(
        "Could not log out of all sessions. Please try again.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Signed in as Steve")).toBeTruthy();
  });

  it("signs out when another request finds the session expired", async () => {
    renderAuth({ "POST /api/auth/refresh": SESSION });
    await screen.findByText("Signed in as Steve");

    act(
      () => void window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT)),
    );

    expect(screen.getByText("Signed out")).toBeTruthy();
  });

  it("tries the refresh again once the network is back after a hiccup", async () => {
    let attempts = 0;
    const { backend } = renderAuth({
      "POST /api/auth/refresh": () =>
        ++attempts === 1 ? fails("SERVICE_UNAVAILABLE") : SESSION,
    });
    await screen.findByText("Signed out");

    fireEvent(window, new Event("online"));

    expect(await screen.findByText("Signed in as Steve")).toBeTruthy();
    expect(backend.inputsOf("POST /api/auth/refresh")).toHaveLength(2);
  });

  it("backs off and retries a failing refresh on its own", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let attempts = 0;
    const { backend } = renderAuth({
      "POST /api/auth/refresh": () =>
        ++attempts < 3 ? fails("SERVICE_UNAVAILABLE") : SESSION,
    });
    await screen.findByText("Signed out");

    await act(() => vi.advanceTimersByTimeAsync(5_000));
    await waitFor(() =>
      expect(backend.inputsOf("POST /api/auth/refresh")).toHaveLength(2),
    );
    await act(() => vi.advanceTimersByTimeAsync(9_000));
    expect(backend.inputsOf("POST /api/auth/refresh")).toHaveLength(2);
    await act(() => vi.advanceTimersByTimeAsync(1_000));

    expect(await screen.findByText("Signed in as Steve")).toBeTruthy();
  });

  it("refreshes the access token shortly before it expires", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { backend } = renderAuth({
      "POST /api/auth/refresh": sessionWith(tokenLasting(60)),
    });
    await screen.findByText("Signed in as Steve");
    expect(backend.inputsOf("POST /api/auth/refresh")).toHaveLength(1);

    await act(() => vi.advanceTimersByTimeAsync(30_000));

    await waitFor(() =>
      expect(backend.inputsOf("POST /api/auth/refresh")).toHaveLength(2),
    );
  });

  it("starts the Discord login and remembers where to come back to", async () => {
    window.history.replaceState({}, "", "/players?tab=bans#top");
    const login: { data: DiscordAuthUrl } = {
      data: { url: "https://discord.com/oauth2/authorize?x=1", state: "s1" },
    };
    const { user } = renderAuth({
      "POST /api/auth/refresh": fails("UNAUTHORIZED"),
      "GET /api/auth/discord": login,
    });
    await screen.findByText("Signed out");

    await user.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() =>
      expect(sessionStorage.getItem("oauth_state")).toBe("s1"),
    );
    expect(sessionStorage.getItem("oauth_redirect")).toBe(
      "/players?tab=bans#top",
    );
  });

  it("says so when the login cannot start", async () => {
    const { user } = renderAuth({
      "POST /api/auth/refresh": fails("UNAUTHORIZED"),
      "GET /api/auth/discord": fails("SERVICE_UNAVAILABLE"),
    });
    await screen.findByText("Signed out");

    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(
      await screen.findByText("Could not start login. Please try again."),
    ).toBeTruthy();
  });

  it("trades the Discord code from the callback url for a session", async () => {
    sessionStorage.setItem("oauth_state", "s1");
    sessionStorage.setItem("oauth_redirect", "/players");
    window.history.replaceState({}, "", "/auth/callback?code=abc&state=s1");
    const { backend } = renderAuth({
      "POST /api/auth/discord/callback": { data: SESSION.data },
    });

    expect(await screen.findByText("Signed in as Steve")).toBeTruthy();
    expect(backend.inputsOf("POST /api/auth/discord/callback")).toEqual([
      { code: "abc", state: "s1" },
    ]);
    expect(backend.routes()).not.toContain("POST /api/auth/refresh");
    expect(sessionStorage.getItem("oauth_state")).toBeNull();
    expect(sessionStorage.getItem("oauth_redirect")).toBeNull();
  });

  it("refuses a callback whose state does not match the one it started", async () => {
    sessionStorage.setItem("oauth_state", "s1");
    window.history.replaceState({}, "", "/auth/callback?code=abc&state=forged");
    const { backend } = renderAuth({});

    await waitFor(() =>
      expect(sessionStorage.getItem("oauth_state")).toBeNull(),
    );
    expect(backend.routes()).toEqual([]);
  });

  it("explains a failed login from the url and clears it from the address bar", async () => {
    window.history.replaceState({}, "", "/?error=state_mismatch&tab=x");
    renderAuthAsInApp({ "POST /api/auth/refresh": fails("UNAUTHORIZED") });

    expect(
      await screen.findByText("Login session expired. Please try again."),
    ).toBeTruthy();
    expect(window.location.search).toBe("?tab=x");
  });

  it("points an unregistered player to the application", async () => {
    window.history.replaceState({}, "", "/?error=unverified");
    renderAuthAsInApp({ "POST /api/auth/refresh": fails("UNAUTHORIZED") });

    expect(await screen.findByText("You're not registered yet")).toBeTruthy();
    expect(
      screen.getByText("You need to apply to join before logging in."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apply to join" })).toBeTruthy();
  });

  it("falls back to the generic message for an unknown login error", async () => {
    window.history.replaceState({}, "", "/?error=whatever");
    renderAuthAsInApp({ "POST /api/auth/refresh": fails("UNAUTHORIZED") });

    expect(
      await screen.findByText("Login failed. Please try again."),
    ).toBeTruthy();
  });
});
