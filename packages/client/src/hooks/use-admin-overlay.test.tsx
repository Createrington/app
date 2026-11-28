import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useAdminOverlay, useOverlayMask } from "@/hooks/use-admin-overlay";
import type { RouterOutput } from "@/lib/trpc";
import { ADMIN, PLAYER, renderHookWith } from "@/test/render";

const OVERLAY: RouterOutput["admin"]["overlay"]["get"] = {
  scriptUrl: "https://tack.example/loader.js",
  apiUrl: "https://tack.example",
  globalName: "Tack",
  maskAttribute: "data-tack-mask",
  project: "app",
};

describe("useAdminOverlay", () => {
  it("never asks for the overlay for a player", () => {
    const { result, backend } = renderHookWith(() => useAdminOverlay(), {
      user: PLAYER,
    });

    expect(result.current).toEqual({ isAdmin: false, overlay: null });
    expect(backend.routes()).toEqual([]);
  });

  it("loads the overlay for an admin", async () => {
    const { result } = renderHookWith(() => useAdminOverlay(), {
      user: ADMIN,
      answers: { "admin.overlay.get": OVERLAY },
    });

    expect(result.current).toEqual({ isAdmin: true, overlay: null });
    await waitFor(() => expect(result.current.overlay).toEqual(OVERLAY));
  });
});

describe("useOverlayMask", () => {
  it("marks content to hide from the overlay's screenshots", async () => {
    const { result } = renderHookWith(() => useOverlayMask(), {
      user: ADMIN,
      answers: { "admin.overlay.get": OVERLAY },
    });

    await waitFor(() =>
      expect(result.current).toEqual({ "data-tack-mask": "true" }),
    );
  });

  it("adds nothing while the overlay is not configured", async () => {
    const { result, backend } = renderHookWith(() => useOverlayMask(), {
      user: ADMIN,
      answers: { "admin.overlay.get": null },
    });

    await waitFor(() =>
      expect(backend.routes()).toContain("admin.overlay.get"),
    );
    expect(result.current).toEqual({});
  });
});
