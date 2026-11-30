import type { PlayerObject } from "skinview3d";
import diamond from "@/assets/items/diamond.png";
import emerald from "@/assets/items/emerald.png";
import goldIngot from "@/assets/items/gold_ingot.png";
import goldenApple from "@/assets/items/golden_apple.png";
import ironIngot from "@/assets/items/iron_ingot.png";
import totemOfUndying from "@/assets/items/totem_of_undying.png";
import { TeamEffect, type EffectContext } from "./core/effect";
import { fx, type FxFrame } from "./core/fx-layer";
import {
  bump,
  clamp01,
  easeInOutCubic,
  easeOutBack,
  rand,
  span,
} from "./core/math";
import { dustBurst } from "./core/particles";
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
import { hopOthers } from "./core/reactions";
import {
  groundPoint,
  pixelsPerUnit,
  toViewport,
  type Point,
} from "./core/screen";
import { stage } from "./core/stage";

const CROUCH_SECONDS = 0.35;
const DIG_END = 1.9;
const FOUND_SECONDS = 0.35;
const RETURN_SECONDS = 0.45;
const DIG_SPEED = 14;
const JUNK_EVERY_MS = 110;
const DUST_EVERY_MS = 420;
const SPARKLE_EVERY_MS = 260;
const ITEM_FADE_MS = 250;

const JUNK = [
  ["#ffd65c", "#d9a441", "#a8742a"],
  ["#c4caca", "#9aa1a0", "#6f7575"],
  ["#e8e8e8", "#c8c8c8", "#9a9a9a"],
  ["#e8a074", "#c2683f", "#8a4325"],
] as const;
const SPARKLE = ["#ffffff", "#fff1b8"] as const;

const FINDS = [
  diamond,
  emerald,
  goldIngot,
  goldenApple,
  ironIngot,
  totemOfUndying,
] as const;
const ITEM_SIZE = 10;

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

const FOUND = joints({
  headX: -0.35,
  headY: 0.15,
  bodyX: -0.1,
  rightArmX: -2.95,
  rightArmZ: -0.1,
  leftArmX: 0.2,
  leftArmZ: 0.55,
  posY: 0.4,
});

export class RummageEffect extends TeamEffect {
  private readonly unit: number;
  private lastJunk = 0;
  private lastDust = 0;
  private lastSparkle = 0;
  private found = false;
  private stopPose: Pose | null = null;
  private crouch = 0;
  private stopCrouch = 0;
  private stoppedNow: number | null = null;
  private painting = true;
  private readonly item = new Image();

  constructor(context: EffectContext) {
    super(context);
    this.unit = pixelsPerUnit(this.viewer);
    this.item.src = FINDS[Math.floor(Math.random() * FINDS.length)];
    stage.focus(this.username, () =>
      this.found ? this.handPoint() : groundPoint(this.viewer),
    );
    fx.paint(this.paint);
  }

  protected animate(player: PlayerObject): void {
    if (this.stoppedAt === null) this.play(player);
    else this.comeBack(player);
  }

  protected onStop(): void {
    this.stopPose = capturePose(this.viewer.playerObject);
    this.stopCrouch = this.crouch;
    this.stoppedNow ??= performance.now();
    stage.blur(this.username);
  }

  dispose(): void {
    this.stoppedNow ??= performance.now();
    stage.blur(this.username);
    resetPlayer(this.viewer.playerObject);
  }

  private handPoint(): Point {
    return toViewport(
      this.viewer,
      this.viewer.playerObject.skin.rightArm,
      0,
      -11,
      0,
    );
  }

  private play(player: PlayerObject): void {
    const time = this.progress;
    const crouch =
      easeOutBack(span(time, 0, CROUCH_SECONDS)) *
      (1 - easeInOutCubic(span(time, DIG_END, DIG_END + 0.15)));
    const found = easeOutBack(span(time, DIG_END, DIG_END + FOUND_SECONDS), 2);

    let pose = mixJoints(REST_JOINTS, CROUCH, crouch);
    const digging = crouch * (time < DIG_END ? 1 : 0);
    const stroke = Math.sin(time * DIG_SPEED);
    pose.leftArmX += stroke * 0.55 * digging;
    pose.rightArmX -= stroke * 0.55 * digging;
    pose.bodyY += stroke * 0.08 * digging;
    pose.headX += Math.abs(stroke) * 0.08 * digging;
    pose = mixJoints(pose, FOUND, found);
    pose.posY += bump(span(time, DIG_END, DIG_END + FOUND_SECONDS)) * 1.6;
    pose.headY += Math.sin(time * 1.8) * 0.12 * found;
    applyJoints(player, pose);
    this.crouch = crouch;
    sneak(player, crouch);

    if (digging > 0.6) this.dig();
    if (time >= DIG_END + 0.1 && !this.found) this.reveal();
    if (this.found) this.sparkle();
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

  private reveal(): void {
    this.found = true;
    hopOthers(this.username, groundPoint(this.viewer), 0.6);
  }

  private sparkle(): void {
    const now = performance.now();
    if (now - this.lastSparkle < SPARKLE_EVERY_MS) return;
    this.lastSparkle = now;
    const at = this.handPoint();
    fx.emit({
      x: at.x + rand(-6, 6) * this.unit,
      y: at.y - rand(2, 8) * this.unit,
      vy: -rand(4, 10) * this.unit,
      life: rand(0.35, 0.55),
      size: rand(1, 1.6) * this.unit,
      sizeEnd: 0.3 * this.unit,
      colors: SPARKLE,
      additive: true,
    });
  }

  private paint = (ctx: CanvasRenderingContext2D, frame: FxFrame): boolean => {
    if (!this.painting) return false;
    const fading =
      this.stoppedNow === null
        ? 0
        : clamp01((frame.now - this.stoppedNow) / ITEM_FADE_MS);
    if (fading >= 1) {
      this.painting = false;
      return false;
    }
    if (!this.found) return true;
    const time = this.stoppedAt ?? this.progress;
    const grow = easeOutBack(span(time, DIG_END + 0.05, DIG_END + 0.3), 2);
    const scale = grow * (1 - fading);
    if (scale <= 0) return true;
    if (!this.item.complete || this.item.naturalWidth === 0) return true;
    const size = Math.round(ITEM_SIZE * this.unit * scale);
    const hand = this.handPoint();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      this.item,
      Math.round(hand.x - size / 2),
      Math.round(hand.y - size - this.unit),
      size,
      size,
    );
    return true;
  };
}
