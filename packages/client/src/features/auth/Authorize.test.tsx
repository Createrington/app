import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Authorize } from "@/features/auth/Authorize";
import { deferred, fails } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

const CONSENT = {
  success: true,
  data: {
    appName: "Sandbox",
    appOrigin: "https://sandbox.createrington.com",
    scopes: ["minecraftUsername", "isMember", "isOwner", "somethingElse"],
  },
};

const REDIRECT = {
  success: true,
  data: { redirectUrl: "https://sandbox.createrington.com/#done" },
};

describe("Authorize", () => {
  it("sends a signed-out player to the login", async () => {
    const { auth } = renderWith(<Authorize />, {
      user: null,
      path: "/authorize?state=abc",
    });

    await waitFor(() => expect(auth.login).toHaveBeenCalledOnce());
    expect(screen.getByRole("status")).toBeTruthy();
  });

  it("says the request expired when the link has no state", () => {
    const { auth } = renderWith(<Authorize />, {
      user: PLAYER,
      path: "/authorize",
    });

    expect(screen.getByText("Authorization request expired")).toBeTruthy();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it("shows the app and every piece of data it asks for, unknown ones by name", async () => {
    const { backend } = renderWith(<Authorize />, {
      user: PLAYER,
      path: "/authorize?state=abc",
      answers: { "GET /api/auth/sso/consent": CONSENT },
    });

    expect(await screen.findByText("Authorize access")).toBeTruthy();
    expect(screen.getByText("Sandbox")).toBeTruthy();
    expect(screen.getByText("https://sandbox.createrington.com")).toBeTruthy();
    expect(
      screen.getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual([
      "Minecraft username",
      "Membership status",
      "Owner status",
      "somethingElse",
    ]);
    const [params] = backend.inputsOf("GET /api/auth/sso/consent");
    expect((params as URLSearchParams).get("state")).toBe("abc");
  });

  it("says the request expired when the consent cannot be loaded", async () => {
    renderWith(<Authorize />, {
      user: PLAYER,
      path: "/authorize?state=abc",
      answers: { "GET /api/auth/sso/consent": fails("NOT_FOUND") },
    });

    expect(
      await screen.findByText("Authorization request expired"),
    ).toBeTruthy();
  });

  it("approves the request and locks both buttons while it is sent", async () => {
    const pending = deferred<typeof REDIRECT>();
    const { user, backend } = renderWith(<Authorize />, {
      user: PLAYER,
      path: "/authorize?state=abc",
      answers: {
        "GET /api/auth/sso/consent": CONSENT,
        "POST /api/auth/sso/authorize": () => pending.promise,
      },
    });

    await user.click(await screen.findByRole("button", { name: "Authorize" }));

    await waitFor(() =>
      expect(backend.inputsOf("POST /api/auth/sso/authorize")).toEqual([
        { state: "abc", action: "approve" },
      ]),
    );
    expect(screen.getByRole("button", { name: "Authorize" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("button", { name: "Deny" })).toHaveProperty(
      "disabled",
      true,
    );
    pending.resolve(REDIRECT);
  });

  it("sends a denial with the same state", async () => {
    const { user, backend } = renderWith(<Authorize />, {
      user: PLAYER,
      path: "/authorize?state=abc",
      answers: {
        "GET /api/auth/sso/consent": CONSENT,
        "POST /api/auth/sso/authorize": REDIRECT,
      },
    });

    await user.click(await screen.findByRole("button", { name: "Deny" }));

    await waitFor(() =>
      expect(backend.inputsOf("POST /api/auth/sso/authorize")).toEqual([
        { state: "abc", action: "deny" },
      ]),
    );
  });

  it("lets the player try again when the decision fails", async () => {
    const { user } = renderWith(<Authorize />, {
      user: PLAYER,
      path: "/authorize?state=abc",
      answers: {
        "GET /api/auth/sso/consent": CONSENT,
        "POST /api/auth/sso/authorize": fails("BAD_REQUEST"),
      },
    });

    await user.click(await screen.findByRole("button", { name: "Authorize" }));

    expect(
      await screen.findByText("Something went wrong. Please try again."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Authorize" })).toHaveProperty(
      "disabled",
      false,
    );
  });
});
