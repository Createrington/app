import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { PortalZoomOverlay } from "@/features/structure-packs/components/hero/portal-zoom-overlay";
import { renderWith } from "@/test/render";

type RotationInfo = RouterOutput["public"]["structurePacks"]["rotationInfo"];

const ROTATION: RotationInfo = {
  enabled: true,
  nextRotationAt: "2027-01-01T12:00:00.000Z",
  boostUnitPrice: 50,
  cycle: 4,
};

const ANSWERS = {
  "public.structurePacks.pool": [],
  "public.structurePacks.rotationInfo": ROTATION,
};

const SOURCE = () => new DOMRect(100, 100, 288, 360);

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

describe("PortalZoomOverlay", () => {
  it("shows nothing while the portal is closed", () => {
    renderWith(
      <PortalZoomOverlay
        open={false}
        onClose={vi.fn()}
        getSourceRect={SOURCE}
      />,
    );

    expect(screen.queryByRole("button", { name: "Exit portal" })).toBeNull();
  });

  it("shows nothing until it knows where the portal sits", () => {
    renderWith(
      <PortalZoomOverlay open onClose={vi.fn()} getSourceRect={null} />,
      { answers: ANSWERS },
    );

    expect(screen.queryByRole("button", { name: "Exit portal" })).toBeNull();
  });

  it("names the rotation cycle and lists the pool once open", async () => {
    renderWith(
      <PortalZoomOverlay open onClose={vi.fn()} getSourceRect={SOURCE} />,
      { answers: ANSWERS },
    );

    expect(await screen.findByText("Cycle 4")).toBeTruthy();
    expect(
      await screen.findByText(
        "No dimensions are available for voting right now.",
      ),
    ).toBeTruthy();
  });

  it("says the rotation is paused when rotations are off", async () => {
    renderWith(
      <PortalZoomOverlay open onClose={vi.fn()} getSourceRect={SOURCE} />,
      {
        answers: {
          ...ANSWERS,
          "public.structurePacks.rotationInfo": {
            ...ROTATION,
            enabled: false,
            nextRotationAt: null,
          },
        },
      },
    );

    expect(await screen.findAllByText("Paused")).not.toHaveLength(0);
  });

  it("closes from the exit button", async () => {
    const onClose = vi.fn();
    const { user } = renderWith(
      <PortalZoomOverlay open onClose={onClose} getSourceRect={SOURCE} />,
      { answers: ANSWERS },
    );

    await user.click(screen.getByRole("button", { name: "Exit portal" }));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes on Escape once the zoom has finished", async () => {
    const onClose = vi.fn();
    renderWith(
      <PortalZoomOverlay open onClose={onClose} getSourceRect={SOURCE} />,
      { answers: ANSWERS },
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();

    await waitFor(() => {
      fireEvent.keyDown(window, { key: "Escape" });
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("locks the page scroll while the portal is up", () => {
    renderWith(
      <PortalZoomOverlay open onClose={vi.fn()} getSourceRect={SOURCE} />,
      { answers: ANSWERS },
    );

    expect(document.body.style.overflow).toBe("hidden");
  });
});
