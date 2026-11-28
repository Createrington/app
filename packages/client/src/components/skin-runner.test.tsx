import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SkinRunner } from "@/components/skin-runner";
import { mountSkinRunner } from "@/lib/skin-runner";
import { renderWith } from "@/test/render";

const destroy = vi.fn();

vi.mock("@/lib/skin-runner", () => ({
  mountSkinRunner: vi.fn(() => ({ destroy })),
}));

beforeEach(() => {
  vi.mocked(mountSkinRunner).mockClear();
  destroy.mockClear();
});

describe("SkinRunner", () => {
  it("starts the game on its canvas with the player's skin", () => {
    renderWith(<SkinRunner uuid="uuid-steve" username="Steve" />);

    const canvas = screen.getByLabelText("Endless runner starring Steve");
    expect(mountSkinRunner).toHaveBeenCalledWith(canvas, {
      uuid: "uuid-steve",
      username: "Steve",
    });
  });

  it("stops the game when it leaves the page", () => {
    const { unmount } = renderWith(
      <SkinRunner uuid="uuid-steve" username="Steve" />,
    );

    unmount();

    expect(destroy).toHaveBeenCalledOnce();
  });

  it("restarts the game with the new skin when the player changes", () => {
    const { rerender } = renderWith(
      <SkinRunner uuid="uuid-steve" username="Steve" />,
    );

    rerender(<SkinRunner uuid="uuid-alex" username="Alex" />);

    expect(destroy).toHaveBeenCalledOnce();
    expect(mountSkinRunner).toHaveBeenLastCalledWith(
      screen.getByLabelText("Endless runner starring Alex"),
      { uuid: "uuid-alex", username: "Alex" },
    );
  });
});
