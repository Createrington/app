import type { PlayerObject } from "skinview3d";
import { TeamEffect, type EffectContext } from "./core/effect";
import { fx } from "./core/fx-layer";
import { bump, easeInOutCubic, easeOutBack, rand, span } from "./core/math";
import { dustBurst, SMOKE } from "./core/particles";
import {
  applyJoints,
  capturePose,
  joints,
  mixJoints,
  mixToRest,
  resetPlayer,
  REST_JOINTS,
  type Pose,
} from "./core/pose";
import { groundPoint, headPoint, pixelsPerUnit } from "./core/screen";
import { stage } from "./core/stage";

const CROUCH_SECONDS = 0.35;
const DIG_END = 1.9;
const STAND_SECONDS = 0.3;
const LOOK_START = DIG_END + 0.25;
const LOOK_SECONDS = 0.4;
const LOOK_SWITCH = LOOK_START + 0.8;
const LOOK_ANGLE = 0.65;
const SLUMP_START = LOOK_SWITCH + 0.9;
const SLUMP_SECONDS = 0.6;
const SIGH_AT = SLUMP_START + 0.45;
const SHAKE_SECONDS = 1.6;
const SHAKE_SPEED = 4;
const RETURN_SECONDS = 0.45;
const DIG_SPEED = 14;
const JUNK_EVERY_MS = 110;
const DUST_EVERY_MS = 420;
const SIGH_PUFFS = 5;

const JUNK = [
  ["#ffd65c", "#d9a441", "#a8742a"],
  ["#c4caca", "#9aa1a0", "#6f7575"],
  ["#e8e8e8", "#c8c8c8", "#9a9a9a"],
  ["#e8a074", "#c2683f", "#8a4325"],
] as const;

const CROUCH = joints({
  headX: 0.5,
  bodyX: 0.4538,
  leftArmX: -0.8,
  leftArmZ: 0.1,
  rightArmX: -0.8,
  rightArmZ: -0.1,
});

const SNEAK_SHIFT = 3.45;
const SNEAK_BODY_Y = 2.1037;
const SNEAK_BODY_Z = 1.3256;
const SNEAK_HEAD_Y = 3.6183;
const SNEAK_ARM_Y = 2.5394;
const SNEAK_ARM_Z = 3.6183;

function sneak(player: PlayerObject, weight: number): void {
  const skin = player.skin;
  skin.body.position.y = -6 - SNEAK_BODY_Y * weight;
  skin.body.position.z = (SNEAK_BODY_Z - SNEAK_SHIFT) * weight;
  skin.head.position.y = -SNEAK_HEAD_Y * weight;
  for (const arm of [skin.leftArm, skin.rightArm]) {
    arm.position.y = -2 - SNEAK_ARM_Y * weight;
    arm.position.z = (SNEAK_ARM_Z - SNEAK_SHIFT) * weight;
  }
  for (const leg of [skin.leftLeg, skin.rightLeg]) {
    leg.position.z = -0.1 - SNEAK_SHIFT * weight;
  }
}

const SLUMP = joints({
  headX: 0.75,
  bodyX: 0.12,
  leftArmX: 0.05,
  leftArmZ: 0.02,
  rightArmX: 0.05,
  rightArmZ: -0.02,
  posY: -0.4,
});

export class RummageEffect extends TeamEffect {
  private readonly unit: number;
  private lastJunk = 0;
  private lastDust = 0;
  private sighed = false;
  private stopPose: Pose | null = null;
  private crouch = 0;
  private stopCrouch = 0;

  constructor(context: EffectContext) {
    super(context);
    this.unit = pixelsPerUnit(this.viewer);
    stage.focus(this.username, () =>
      this.progress >= DIG_END
        ? headPoint(this.viewer)
        : groundPoint(this.viewer),
    );
  }

  protected animate(player: PlayerObject): void {
    if (this.stoppedAt === null) this.play(player);
    else this.comeBack(player);
  }

  protected onStop(): void {
    this.stopPose = capturePose(this.viewer.playerObject);
    this.stopCrouch = this.crouch;
    stage.blur(this.username);
  }

  dispose(): void {
    stage.blur(this.username);
    resetPlayer(this.viewer.playerObject);
  }

  private play(player: PlayerObject): void {
    const time = this.progress;
    const crouch =
      easeOutBack(span(time, 0, CROUCH_SECONDS)) *
      (1 - easeInOutCubic(span(time, DIG_END, DIG_END + STAND_SECONDS)));
    const slump = easeInOutCubic(
      span(time, SLUMP_START, SLUMP_START + SLUMP_SECONDS),
    );

    let pose = mixJoints(REST_JOINTS, CROUCH, crouch);
    const digging = crouch * (time < DIG_END ? 1 : 0);
    const stroke = Math.sin(time * DIG_SPEED);
    pose.leftArmX += stroke * 0.55 * digging;
    pose.rightArmX -= stroke * 0.55 * digging;
    pose.bodyY += stroke * 0.08 * digging;
    pose.headX += Math.abs(stroke) * 0.08 * digging;
    pose = mixJoints(pose, SLUMP, slump);
    const shake = bump(
      span(time, SLUMP_START + SLUMP_SECONDS * 0.5, SIGH_AT + SHAKE_SECONDS),
    );
    pose.headY += Math.sin((time - SLUMP_START) * SHAKE_SPEED) * 0.18 * shake;
    const look = this.lookAround(time);
    pose.headY += look;
    pose.bodyY += look * 0.2;
    applyJoints(player, pose);
    this.crouch = crouch;
    sneak(player, crouch);

    if (digging > 0.6) this.dig();
    if (time >= SIGH_AT && !this.sighed) this.sigh();
  }

  private lookAround(time: number): number {
    const turn = (start: number) =>
      easeInOutCubic(span(time, start, start + LOOK_SECONDS));
    return (
      LOOK_ANGLE *
      (turn(LOOK_START) - 2 * turn(LOOK_SWITCH) + turn(SLUMP_START))
    );
  }

  private comeBack(player: PlayerObject): void {
    const t = span(this.progress - (this.stoppedAt ?? 0), 0, RETURN_SECONDS);
    const eased = easeInOutCubic(t);
    if (this.stopPose) mixToRest(player, this.stopPose, eased);
    sneak(player, this.stopCrouch * (1 - eased));
    if (t >= 1) this.finish();
  }

  private dig(): void {
    const now = performance.now();
    const ground = groundPoint(this.viewer);
    if (now - this.lastDust >= DUST_EVERY_MS) {
      this.lastDust = now;
      dustBurst(ground, this.unit, 4, 0.5);
    }
    if (now - this.lastJunk < JUNK_EVERY_MS) return;
    this.lastJunk = now;
    const side = Math.random() < 0.5 ? -1 : 1;
    fx.emit({
      x: ground.x + rand(-3, 3) * this.unit,
      y: ground.y - 4 * this.unit,
      vx: side * rand(14, 34) * this.unit,
      vy: -rand(48, 72) * this.unit,
      gravity: 150 * this.unit,
      drag: 0.4,
      life: rand(0.9, 1.3),
      size: rand(1.6, 2.4) * this.unit,
      colors: JUNK[Math.floor(Math.random() * JUNK.length)],
      fadeFrom: 0.75,
      floor: ground.y,
    });
  }

  private sigh(): void {
    this.sighed = true;
    const head = headPoint(this.viewer);
    for (let puff = 0; puff < SIGH_PUFFS; puff++) {
      fx.emit({
        x: head.x + rand(-2, 2) * this.unit,
        y: head.y + rand(0, 3) * this.unit,
        vx: rand(-4, 4) * this.unit,
        vy: -rand(6, 12) * this.unit,
        drag: 1.2,
        life: rand(0.7, 1.1),
        size: rand(1.6, 2.4) * this.unit,
        sizeEnd: 0.6 * this.unit,
        colors: SMOKE,
        alpha: 0.8,
      });
    }
  }
}
