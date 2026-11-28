import { afterEach, describe, expect, it, vi } from "vitest";
import { Object3D } from "three";
import type { PlayerObject, SkinViewer } from "skinview3d";
import {
  flinchOthers,
  hopOthers,
} from "@/features/team/effects/core/reactions";
import {
  stage,
  type GuestAnimation,
  type GuestFactory,
  type StageMember,
} from "@/features/team/effects/core/stage";

function box(centre: number) {
  return { left: centre - 50, width: 100, top: 0, height: 200 };
}

function fakePlayer(): PlayerObject {
  const player = new Object3D() as Object3D & {
    skin: Record<string, Object3D>;
  };
  player.skin = Object.fromEntries(
    ["head", "body", "leftArm", "rightArm", "leftLeg", "rightLeg"].map(
      (part) => [part, new Object3D()],
    ),
  );
  return player as unknown as PlayerObject;
}

type Guest = { animation: GuestAnimation; done: () => void };

function member(username: string, centre: number, busy = false) {
  const guests: Guest[] = [];
  const animate = vi.fn();
  const entry: StageMember = {
    username,
    viewer: {
      canvas: { getBoundingClientRect: () => box(centre) },
    } as unknown as SkinViewer,
    card: {
      getBoundingClientRect: () => box(centre),
      animate,
    } as unknown as HTMLElement,
    isBusy: () => busy,
    playGuest: (create: GuestFactory) => {
      if (busy) return null;
      const done = vi.fn();
      guests.push({ animation: create(entry.viewer, done), done });
      return { cancel: () => undefined };
    },
    notice: () => undefined,
  };
  return { entry, guests, animate };
}

describe("reactions", () => {
  const leaves: (() => void)[] = [];

  function onStage(...members: ReturnType<typeof member>[]) {
    members.forEach(({ entry }) => leaves.push(stage.register(entry)));
  }

  afterEach(() => {
    leaves.splice(0).forEach((leave) => leave());
  });

  it("makes the players near a blast flinch, but not the source", () => {
    const source = member("steve", 0);
    const near = member("alex", 200);
    const far = member("notch", 900);
    onStage(source, near, far);

    const handles = flinchOthers("steve", { x: 0, y: 0 }, 400, 0.5);

    expect(handles).toHaveLength(1);
    expect(near.guests).toHaveLength(1);
    expect(far.guests).toHaveLength(0);
    expect(source.guests).toHaveLength(0);
  });

  it("skips a player who is busy with their own effect", () => {
    const busy = member("alex", 100, true);
    onStage(member("steve", 0), busy);

    expect(flinchOthers("steve", { x: 0, y: 0 }, 400, 0.5)).toEqual([]);
  });

  it("raises the arm facing the blast and lets go after the hold", () => {
    const left = member("alex", -100);
    const right = member("notch", 100);
    onStage(member("steve", 0), left, right);
    flinchOthers("steve", { x: 0, y: 0 }, 400, 0.2);
    const playerLeft = fakePlayer();
    const playerRight = fakePlayer();

    left.guests[0].animation.update(playerLeft, 0.16);
    left.guests[0].animation.update(playerLeft, 0.01);
    right.guests[0].animation.update(playerRight, 0.16);
    right.guests[0].animation.update(playerRight, 0.01);

    expect(playerLeft.skin.leftArm.rotation.x).toBeLessThan(-1);
    expect(playerRight.skin.rightArm.rotation.x).toBeLessThan(-1);
    expect(left.guests[0].done).not.toHaveBeenCalled();

    left.guests[0].animation.update(playerLeft, 1);
    left.guests[0].animation.update(playerLeft, 0);
    expect(left.guests[0].done).toHaveBeenCalled();
    expect(playerLeft.skin.leftArm.rotation.x).toBeCloseTo(0);
  });

  it("hops the other cards, the nearest ones highest and first", () => {
    const near = member("alex", 100);
    const far = member("notch", 1000);
    onStage(member("steve", 0), near, far);

    hopOthers("steve", { x: 0, y: 0 }, 1);

    const [nearFrames, nearTiming] = near.animate.mock.calls[0];
    const [farFrames, farTiming] = far.animate.mock.calls[0];
    const lift = (frames: { translate: string }[]) =>
      -parseFloat(frames[1].translate.split(" ")[1]);
    expect(lift(nearFrames)).toBeGreaterThan(lift(farFrames));
    expect(nearTiming.delay).toBeLessThan(farTiming.delay);
  });
});
