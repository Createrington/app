import { describe, expect, it, vi } from "vitest";
import { TeamPodium } from "@/features/team/components/team-podium";
import { stage } from "@/features/team/effects/core/stage";
import { renderWith } from "@/test/render";

vi.mock("skinview3d", async (importOriginal) => {
  const actual = await importOriginal<typeof import("skinview3d")>();
  class FakeSkinViewer {
    canvas: HTMLCanvasElement;
    playerObject = new actual.PlayerObject();
    controls = { dispose: () => undefined };
    animation: unknown = null;

    constructor({ canvas }: { canvas: HTMLCanvasElement }) {
      this.canvas = canvas;
    }

    setSize() {}
    render() {}
    loadSkin() {
      return new Promise(() => {});
    }
    dispose() {}
  }
  return { ...actual, SkinViewer: FakeSkinViewer };
});

describe("TeamPodium", () => {
  it("takes the stage while shown and clears it when gone", () => {
    const { unmount } = renderWith(<TeamPodium />);
    expect(stage.root).not.toBeNull();
    expect(stage.all()).not.toHaveLength(0);

    unmount();

    expect(stage.root).toBeNull();
    expect(stage.all()).toHaveLength(0);
  });
});
