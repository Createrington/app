import { describe, expect, it } from "vitest";
import { Object3D } from "three";
import { PlayerAnimation, type PlayerObject } from "skinview3d";
import {
  BlendedAnimation,
  REST_JOINTS,
  applyJoints,
  capturePose,
  joints,
  layerJoints,
  mixFromPose,
  mixJoints,
  mixToRest,
  symmetric,
} from "@/features/team/effects/core/pose";

const PARTS = [
  "head",
  "body",
  "leftArm",
  "rightArm",
  "leftLeg",
  "rightLeg",
] as const;

function fakePlayer(): PlayerObject {
  const player = new Object3D() as Object3D & {
    skin: Record<string, Object3D>;
  };
  player.skin = Object.fromEntries(PARTS.map((part) => [part, new Object3D()]));
  return player as unknown as PlayerObject;
}

function pose(player: PlayerObject, rotate: number) {
  PARTS.forEach((part, i) => player.skin[part].rotation.set(rotate * i, 0, 0));
  player.position.set(1, 2, 3);
  player.rotation.set(0, rotate, 0);
  player.scale.set(2, 2, 2);
}

class Raise extends PlayerAnimation {
  protected animate(player: PlayerObject): void {
    player.skin.leftArm.rotation.x = 2;
  }
}

describe("captured poses", () => {
  it("restores a pose fully at weight zero", () => {
    const player = fakePlayer();
    pose(player, 0.3);
    const saved = capturePose(player);
    pose(player, 1.1);

    mixFromPose(player, saved, 0);

    expect(player.skin.rightLeg.rotation.x).toBeCloseTo(0.3 * 5);
    expect(player.rotation.y).toBeCloseTo(0.3);
  });

  it("keeps the current pose at weight one", () => {
    const player = fakePlayer();
    pose(player, 0.3);
    const saved = capturePose(player);
    pose(player, 1.1);

    mixFromPose(player, saved, 1);

    expect(player.skin.rightLeg.rotation.x).toBeCloseTo(1.1 * 5);
    expect(player.position.toArray()).toEqual([1, 2, 3]);
  });

  it("blends halfway between the saved and current pose", () => {
    const player = fakePlayer();
    player.skin.head.rotation.x = 0;
    player.position.y = 0;
    const saved = capturePose(player);
    player.skin.head.rotation.x = 1;
    player.position.y = 4;

    mixFromPose(player, saved, 0.5);

    expect(player.skin.head.rotation.x).toBeCloseTo(0.5);
    expect(player.position.y).toBeCloseTo(2);
  });

  it("turns the body the short way round", () => {
    const player = fakePlayer();
    player.rotation.y = Math.PI * 0.9;
    const saved = capturePose(player);
    player.rotation.y = -Math.PI * 0.9;

    mixFromPose(player, saved, 0.5);

    expect(Math.abs(player.rotation.y)).toBeCloseTo(Math.PI);
  });

  it("eases a saved pose back to rest", () => {
    const player = fakePlayer();
    pose(player, 0.4);
    const saved = capturePose(player);

    mixToRest(player, saved, 1);

    expect(player.skin.rightArm.rotation.x).toBe(0);
    expect(player.position.toArray()).toEqual([0, 0, 0]);
    expect(player.scale.toArray()).toEqual([1, 1, 1]);
  });
});

describe("BlendedAnimation", () => {
  it("starts from the captured pose and reaches the animation", () => {
    const player = fakePlayer();
    player.skin.leftArm.rotation.x = -1;
    const blended = new BlendedAnimation(new Raise(), capturePose(player), 0.5);

    blended.update(player, 0.25);
    expect(player.skin.leftArm.rotation.x).toBeCloseTo(-1);

    blended.update(player, 0.25);
    const midway = player.skin.leftArm.rotation.x;
    expect(midway).toBeGreaterThan(-1);
    expect(midway).toBeLessThan(2);

    blended.update(player, 0.25);
    expect(player.skin.leftArm.rotation.x).toBe(2);
    blended.update(player, 0.25);
    expect(player.skin.leftArm.rotation.x).toBe(2);
  });
});

describe("joint poses", () => {
  it("fills unset joints with the rest pose", () => {
    expect(joints({ headX: 1 })).toEqual({ ...REST_JOINTS, headX: 1 });
  });

  it("mirrors a symmetric pose across the body", () => {
    const pose = symmetric({ armY: 0.4, armZ: 0.2, legZ: 0.1, posY: 2 });

    expect(pose.leftArmY).toBe(0.4);
    expect(pose.rightArmY).toBe(-0.4);
    expect(pose.leftArmZ).toBe(0.2);
    expect(pose.rightArmZ).toBe(-0.2);
    expect(pose.leftLegZ).toBe(0.1);
    expect(pose.rightLegZ).toBe(-0.1);
    expect(pose.posY).toBe(2);
  });

  it("keeps the arms slightly out at rest", () => {
    const pose = symmetric({});

    expect(pose.leftArmZ).toBe(REST_JOINTS.leftArmZ);
    expect(pose.leftArmZ).toBeGreaterThan(0);
    expect(pose.rightArmZ).toBe(-pose.leftArmZ);
  });

  it("mixes two poses joint by joint", () => {
    const mixed = mixJoints(joints({ headX: 0 }), joints({ headX: 2 }), 0.25);

    expect(mixed.headX).toBe(0.5);
    expect(mixed.leftArmZ).toBe(REST_JOINTS.leftArmZ);
  });

  it("layers only the change a pose makes from rest", () => {
    const base = joints({ headX: 1, leftArmZ: 0.5 });
    const layered = layerJoints(base, joints({ headX: 0.4 }), 0.5);

    expect(layered.headX).toBeCloseTo(1.2);
    expect(layered.leftArmZ).toBeCloseTo(0.5);
  });

  it("sets the joints on the player", () => {
    const player = fakePlayer();

    applyJoints(player, joints({ headY: 0.3, rightLegX: -0.5, posY: 1.5 }));

    expect(player.skin.head.rotation.y).toBe(0.3);
    expect(player.skin.rightLeg.rotation.x).toBe(-0.5);
    expect(player.skin.rightLeg.rotation.y).toBe(0);
    expect(player.position.y).toBe(1.5);
  });
});
