import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Settings } from "@/features/settings/Settings";
import type { RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";
import { AuthRole } from "@createrington/shared/auth";

type Me = RouterOutput["user"]["account"]["me"];
type Session = RouterOutput["user"]["account"]["sessions"][number];

const ME: Me = {
  discordId: PLAYER.discordId,
  discordUsername: "steve",
  discordAvatar: null,
  minecraftUuid: PLAYER.minecraftUuid,
  minecraftUsername: "Steve",
  role: AuthRole.USER,
  isOwner: false,
  createdAt: "2025-03-14T12:00:00.000Z",
};

const DESKTOP: Session = {
  id: 11,
  ipAddress: "203.0.113.7",
  userAgent:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
  createdAt: "2026-11-20T12:00:00.000Z",
  lastUsedAt: "2026-11-28T11:00:00.000Z",
  expiresAt: "2026-12-20T12:00:00.000Z",
};

const DESKTOP_LABEL = /^Chrome\/120\.0\.0\.0 \S Windows$/;

const UNKNOWN: Session = {
  ...DESKTOP,
  id: 12,
  ipAddress: null,
  userAgent: null,
};

function answersWith(overrides: Answers = {}): Answers {
  return {
    "user.account.me": ME,
    "user.account.sessions": [DESKTOP],
    ...overrides,
  };
}

function captureObjectUrls(): Blob[] {
  const blobs: Blob[] = [];
  Object.assign(URL, {
    createObjectURL: (blob: Blob) => {
      blobs.push(blob);
      return "blob:export";
    },
    revokeObjectURL: () => undefined,
  });
  return blobs;
}

afterEach(() => {
  Reflect.deleteProperty(URL, "createObjectURL");
  Reflect.deleteProperty(URL, "revokeObjectURL");
  vi.restoreAllMocks();
});

describe("Settings", () => {
  it("shows the linked accounts and the role", async () => {
    renderWith(<Settings />, { user: PLAYER, answers: answersWith() });

    expect(await screen.findByText("Discord: steve")).toBeTruthy();
    expect(screen.getByText("Member")).toBeTruthy();
    expect(screen.getByText(PLAYER.discordId)).toBeTruthy();
    expect(screen.getByText("8667ba71...").getAttribute("title")).toBe(
      PLAYER.minecraftUuid,
    );
  });

  it("marks an admin account", async () => {
    renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith({
        "user.account.me": { ...ME, role: AuthRole.ADMIN },
      }),
    });

    expect(await screen.findByText("Admin")).toBeTruthy();
  });

  it("offers a retry when the account cannot be loaded", async () => {
    const { user, backend } = renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith({ "user.account.me": fails("NOT_FOUND") }),
    });

    expect(await screen.findByText("Couldn't load your account.")).toBeTruthy();
    backend.answer("user.account.me", ME);
    const card = screen.getByText("Couldn't load your account.").parentElement;
    await user.click(
      within(card as HTMLElement).getByRole("button", { name: "Try Again" }),
    );

    expect(await screen.findByText("Discord: steve")).toBeTruthy();
  });

  it("names each session by browser and system", async () => {
    renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith({ "user.account.sessions": [DESKTOP, UNKNOWN] }),
    });

    expect(await screen.findByText(DESKTOP_LABEL)).toBeTruthy();
    expect(screen.getByText("Unknown device")).toBeTruthy();
    expect(screen.getByText("(2)")).toBeTruthy();
  });

  it("names a phone by its own system", async () => {
    renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith({
        "user.account.sessions": [
          {
            ...DESKTOP,
            id: 13,
            userAgent:
              "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1",
          },
          {
            ...DESKTOP,
            id: 14,
            userAgent:
              "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36",
          },
        ],
      }),
    });

    expect(
      await screen.findByText(/^Safari\/604\.1 \S iOS 17\.4$/),
    ).toBeTruthy();
    expect(
      screen.getByText(/^Chrome\/124\.0\.0\.0 \S Android 14$/),
    ).toBeTruthy();
  });

  it("hides the session IP until the player reveals it", async () => {
    const { user } = renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith(),
    });

    const reveal = await screen.findByRole("button", {
      name: "Reveal IP address",
    });
    expect(reveal.getAttribute("aria-pressed")).toBe("false");
    await user.click(reveal);

    expect(
      screen
        .getByRole("button", { name: "Hide IP address" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("revokes a session and reloads the list", async () => {
    const { user, backend } = renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith({ "user.account.revokeSession": undefined }),
    });

    await screen.findByText(DESKTOP_LABEL);
    backend.answer("user.account.sessions", []);
    await user.click(screen.getByRole("button", { name: "Revoke" }));

    expect(await screen.findByText("No active sessions")).toBeTruthy();
    expect(backend.inputsOf("user.account.revokeSession")).toEqual([
      { id: 11 },
    ]);
  });

  it("offers a retry when the sessions cannot be loaded", async () => {
    renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith({ "user.account.sessions": fails("BAD_REQUEST") }),
    });

    expect(
      await screen.findByText("Couldn't load your sessions."),
    ).toBeTruthy();
  });

  it("downloads the data export as a json file", async () => {
    const blobs = captureObjectUrls();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const { user } = renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith({
        "user.account.exportData": { player: { minecraftUsername: "Steve" } },
      }),
    });

    await user.click(screen.getByRole("button", { name: "Export" }));

    await waitFor(() => expect(click).toHaveBeenCalledOnce());
    expect(JSON.parse(await blobs[0].text())).toEqual({
      player: { minecraftUsername: "Steve" },
    });
    expect(click.mock.contexts[0]).toHaveProperty(
      "download",
      expect.stringMatching(
        /^createrington-data-export-\d{4}-\d{2}-\d{2}\.json$/,
      ),
    );
  });

  it("explains a refused data export", async () => {
    const { user } = renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith({
        "user.account.exportData": fails(
          "TOO_MANY_REQUESTS",
          "Too many exports, try again later",
        ),
      }),
    });

    await user.click(screen.getByRole("button", { name: "Export" }));

    expect(
      await screen.findByText("Too many exports, try again later"),
    ).toBeTruthy();
  });

  it("deletes the account only after the phrase is typed, then logs out", async () => {
    const { user, backend, auth } = renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith({ "user.account.deleteAccount": undefined }),
    });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("button", {
      name: "Permanently delete account",
    });
    expect(confirm).toHaveProperty("disabled", true);
    await user.type(
      screen.getByPlaceholderText("DELETE MY ACCOUNT"),
      "DELETE MY ACCOUNT",
    );
    await user.click(confirm);

    await waitFor(() => expect(auth.logout).toHaveBeenCalledOnce());
    expect(backend.inputsOf("user.account.deleteAccount")).toEqual([
      { confirmation: "DELETE MY ACCOUNT" },
    ]);
  });

  it("clears the typed phrase when the delete dialog is closed", async () => {
    const { user } = renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith(),
    });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.type(
      await screen.findByPlaceholderText("DELETE MY ACCOUNT"),
      "DELETE MY ACCOUNT",
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(
      (
        await screen.findByPlaceholderText<HTMLInputElement>(
          "DELETE MY ACCOUNT",
        )
      ).value,
    ).toBe("");
  });

  it("keeps the player signed in when the deletion fails", async () => {
    const { user, auth } = renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith({
        "user.account.deleteAccount": fails(
          "INTERNAL_SERVER_ERROR",
          "Discord kick failed",
        ),
      }),
    });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.type(
      await screen.findByPlaceholderText("DELETE MY ACCOUNT"),
      "DELETE MY ACCOUNT",
    );
    await user.click(
      screen.getByRole("button", { name: "Permanently delete account" }),
    );

    expect(await screen.findByText("Discord kick failed")).toBeTruthy();
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it("logs out of every session after confirming", async () => {
    const { user, auth } = renderWith(<Settings />, {
      user: PLAYER,
      answers: answersWith(),
    });

    await user.click(screen.getByRole("button", { name: "Logout All" }));
    await user.click(
      await screen.findByRole("button", { name: "Log out everywhere" }),
    );

    await waitFor(() => expect(auth.logoutAll).toHaveBeenCalledOnce());
  });
});
