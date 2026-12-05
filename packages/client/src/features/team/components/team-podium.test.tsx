import { screen } from "@testing-library/react";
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

const TEAM = [
  ["saunhardy", "Owner"],
  ["Agent772", "Developer"],
  ["The_BigShot", "Developer"],
  ["diablothe2nd", "Admin"],
  ["Tetsuoken", "Admin"],
  ["Cailin05", "Admin"],
  ["Saidai_V", "Admin"],
  ["DaCrazyRaccoon", "Admin"],
  ["Voidversa", "Designer"],
] as const;

describe("TeamPodium", () => {
  it("stands every team member with their role", () => {
    renderWith(<TeamPodium />);

    for (const [username, role] of TEAM) {
      const card = screen.getByRole("button", {
        name: new RegExp(`^3D skin of ${username}`),
      });
      expect(card.textContent).toContain(username);
      expect(card.textContent).toContain(role);
    }
  });

  it("puts the owner in the middle of the podium", () => {
    renderWith(<TeamPodium />);

    const order = screen
      .getAllByRole("img", { name: /^3D skin of / })
      .map((img) => img.getAttribute("aria-label")!.replace("3D skin of ", ""));
    expect(order.indexOf("saunhardy")).toBe(4);
  });

  it("takes the stage while shown and clears it when gone", () => {
    const { unmount } = renderWith(<TeamPodium />);
    expect(stage.root).not.toBeNull();
    expect(stage.all()).toHaveLength(TEAM.length);

    unmount();

    expect(stage.root).toBeNull();
    expect(stage.all()).toHaveLength(0);
  });
});
