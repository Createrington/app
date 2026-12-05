import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlayerAnimation, type PlayerObject } from "skinview3d";
import { SkinViewer } from "@/features/team/components/skin-viewer";
import { stage } from "@/features/team/effects/core/stage";
import type { Deferred } from "@/test/backend";
import { renderWith } from "@/test/render";

const viewers = vi.hoisted(() => [] as FakeViewer[]);

interface FakeViewer {
  canvas: HTMLCanvasElement;
  skinLoad: Deferred<void>;
  disposed: boolean;
  animation: unknown;
  renders: number;
}

vi.mock("skinview3d", async (importOriginal) => {
  const actual = await importOriginal<typeof import("skinview3d")>();
  const { deferred } = await import("@/test/backend");
  class FakeSkinViewer {
    canvas: HTMLCanvasElement;
    playerObject = new actual.PlayerObject();
    controls = { dispose: () => undefined };
    autoRotate = true;
    animation: unknown = null;
    renderPaused = false;
    fov = 50;
    zoom = 0.9;
    disposed = false;
    renders = 0;
    skinLoad: Deferred<void>;

    constructor({ canvas }: { canvas: HTMLCanvasElement }) {
      this.canvas = canvas;
      this.skinLoad = deferred<void>();
      viewers.push(this);
    }

    setSize() {}
    render() {
      this.renders += 1;
    }
    loadSkin() {
      return this.skinLoad.promise;
    }
    dispose() {
      this.disposed = true;
    }
  }
  return { ...actual, SkinViewer: FakeSkinViewer };
});

class Wave extends PlayerAnimation {
  protected animate(player: PlayerObject): void {
    player.skin.rightArm.rotation.z = 2;
  }
}

function renderViewer(username = "Steve") {
  return renderWith(
    <SkinViewer
      skin="/skins/steve.png"
      username={username}
      width={110}
      height={170}
      hoverAnimation="flashlight"
    />,
  );
}

function latest() {
  return viewers.slice(-1)[0];
}

function guestOf(username: string) {
  return stage.all().find((member) => member.username === username)!;
}

describe("SkinViewer", () => {
  afterEach(() => {
    viewers.length = 0;
  });

  it("spins while the skin loads", () => {
    renderViewer();

    expect(screen.getByRole("img", { name: "3D skin of Steve" })).toBeTruthy();
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
  });

  it("shows the player once the skin is in", async () => {
    renderViewer();

    await act(async () => {
      latest().skinLoad.resolve();
      await Promise.resolve();
    });

    expect(screen.queryByRole("status")).toBeNull();
    expect(
      screen
        .getByRole("img", { name: "3D skin of Steve" })
        .contains(latest().canvas),
    ).toBe(true);
  });

  it("stops spinning when the skin fails to load", async () => {
    renderViewer();

    await act(async () => {
      latest().skinLoad.reject(new Error("404"));
      await Promise.resolve();
    });

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("starts the idle animation straight away", () => {
    renderViewer();

    expect(latest().animation).not.toBeNull();
  });

  it("joins the stage while shown and leaves when gone", () => {
    const { unmount } = renderViewer("Alex");
    expect(stage.all().map((member) => member.username)).toContain("Alex");
    const viewer = latest();

    unmount();

    expect(stage.all().map((member) => member.username)).not.toContain("Alex");
    expect(viewer.disposed).toBe(true);
    expect(viewer.canvas.isConnected).toBe(false);
  });

  it("only lends the player to another effect once its skin is in", async () => {
    renderViewer("Notch");
    const guest = () => new Wave();

    expect(guestOf("Notch").playGuest(guest)).toBeNull();
    await act(async () => {
      latest().skinLoad.resolve();
      await Promise.resolve();
    });
    const handle = guestOf("Notch").playGuest(guest);

    expect(handle).not.toBeNull();
    expect(guestOf("Notch").isBusy()).toBe(false);
    expect(latest().renders).toBeGreaterThan(0);
  });

  it("goes back to idling when a borrowed animation is cancelled", async () => {
    renderViewer("Jeb");
    await act(async () => {
      latest().skinLoad.resolve();
      await Promise.resolve();
    });
    const handle = guestOf("Jeb").playGuest(() => new Wave());
    const borrowed = latest().animation;

    handle?.cancel();

    expect(latest().animation).not.toBe(borrowed);
  });

  it("ignores a hover before the skin is in", async () => {
    const { user } = renderViewer();
    const idle = latest().animation;

    await user.hover(screen.getByRole("img", { name: "3D skin of Steve" }));

    expect(latest().animation).toBe(idle);
  });
});
