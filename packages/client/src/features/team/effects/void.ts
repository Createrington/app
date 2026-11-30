import type { PlayerObject } from "skinview3d";
import { prefersReducedMotion } from "@/lib/motion";
import { TeamEffect, type EffectContext } from "./core/effect";
import { fx } from "./core/fx-layer";
import { easeInOutCubic, easeOutBack, rand, span } from "./core/math";
import { poof } from "./core/particles";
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
import { flinchOthers } from "./core/reactions";
import {
  headPoint,
  pixelsPerUnit,
  toViewport,
  type Point,
} from "./core/screen";
import { SkinDissolve } from "./core/skin-dissolve";
import { stage } from "./core/stage";

const STANCE_SECONDS = 0.4;
const VOID_IN_START = 0.1;
const VOID_IN_END = 0.7;
const HOPS = [
  { at: 0.85, across: -0.3, up: 0.5 },
  { at: 1.45, across: 0.35, up: 0.3 },
  { at: 2.05, across: 0, up: 0 },
] as const;
const BLINK_SECONDS = 0.09;
const RETURN_SECONDS = 0.45;
const PARTICLE_EVERY_MS = 60;
const HOP_BURST = 14;
const FALLBACK_CARD_WIDTH = 110;
const FALLBACK_CARD_HEIGHT = 170;

const PORTAL = ["#e9dcff", "#b57cff", "#7a3fd1", "#3a1a78"] as const;
const VOID_SHADES: readonly (readonly [number, number, number])[] = [
  [10, 5, 26],
  [24, 12, 54],
  [42, 20, 92],
  [70, 36, 140],
  [110, 66, 196],
  [181, 124, 255],
];
const VOID_EDGE = [181, 124, 255] as const;

const STANCE = joints({
  headX: 0.1,
  bodyX: 0.08,
  leftArmX: -0.15,
  leftArmZ: 0.35,
  rightArmX: -0.15,
  rightArmZ: -0.35,
  posY: -0.3,
});

function voidSkinUrl(source: HTMLCanvasElement): string | null {
  const ctx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const { width, height } = source;
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;
    const light =
      (0.299 * data[index] +
        0.587 * data[index + 1] +
        0.114 * data[index + 2]) /
      255;
    const shade =
      VOID_SHADES[
        Math.min(VOID_SHADES.length - 1, Math.floor(light * VOID_SHADES.length))
      ];
    data[index] = shade[0];
    data[index + 1] = shade[1];
    data[index + 2] = shade[2];
  }
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  out.getContext("2d")?.putImageData(pixels, 0, 0);
  return out.toDataURL("image/png");
}

export class VoidEffect extends TeamEffect {
  private readonly unit: number;
  private readonly hopWidth: number;
  private readonly hopHeight: number;
  private readonly reduced = prefersReducedMotion();
  private readonly skin: SkinDissolve | null;
  private hopsDone = 0;
  private away = false;
  private blinkAt = Number.NEGATIVE_INFINITY;
  private voidness = 0;
  private lastParticle = 0;
  private stopPose: Pose | null = null;
  private stopVoidness = 0;

  constructor(context: EffectContext) {
    super(context);
    const viewer = this.viewer;
    this.unit = pixelsPerUnit(viewer);
    const cardRect = this.card?.getBoundingClientRect();
    this.hopWidth = cardRect?.width ?? FALLBACK_CARD_WIDTH;
    this.hopHeight = cardRect?.height ?? FALLBACK_CARD_HEIGHT;

    const url = voidSkinUrl(viewer.skinCanvas);
    this.skin = url
      ? new SkinDissolve(viewer, url, {
          sweep: "up",
          edge: VOID_EDGE,
          model: viewer.playerObject.skin.modelType,
        })
      : null;

    if (this.card) this.card.style.zIndex = "9999";
    stage.focus(this.username, () => headPoint(viewer));
  }

  protected animate(player: PlayerObject): void {
    if (this.stoppedAt === null) this.play(player);
    else this.comeBack(player);
  }

  protected onStop(): void {
    this.stopPose = capturePose(this.viewer.playerObject);
    this.stopVoidness = this.voidness;
    stage.blur(this.username);
    if (this.away) this.teleport(0, 0);
  }

  dispose(): void {
    stage.blur(this.username);
    this.skin?.dispose();
    resetPlayer(this.viewer.playerObject);
    const canvas = this.viewer.canvas;
    canvas.style.transform = "";
    canvas.style.visibility = "";
    if (this.card) this.card.style.zIndex = "";
  }

  private bodyPoint(): Point {
    return toViewport(this.viewer, this.viewer.playerWrapper, 0, 0, 0);
  }

  private play(player: PlayerObject): void {
    const time = this.progress;
    this.setVoidness(easeInOutCubic(span(time, VOID_IN_START, VOID_IN_END)));

    const pose = mixJoints(
      REST_JOINTS,
      STANCE,
      easeOutBack(span(time, 0, STANCE_SECONDS)),
    );
    pose.headY += Math.sin(time * 23) * 0.06 * this.voidness;
    pose.headZ += Math.sin(time * 17 + 1.3) * 0.04 * this.voidness;
    applyJoints(player, pose);

    while (this.hopsDone < HOPS.length && time >= HOPS[this.hopsDone].at) {
      const hop = HOPS[this.hopsDone];
      this.teleport(hop.across * this.hopWidth, -hop.up * this.hopHeight);
      this.hopsDone++;
    }
    this.updateBlink();
    if (this.voidness > 0.2) this.drift();
  }

  private comeBack(player: PlayerObject): void {
    const t = span(this.progress - (this.stoppedAt ?? 0), 0, RETURN_SECONDS);
    const eased = easeInOutCubic(t);
    if (this.stopPose) mixToRest(player, this.stopPose, eased);
    this.setVoidness(this.stopVoidness * (1 - eased));
    this.updateBlink();
    if (t >= 1) this.finish();
  }

  private setVoidness(voidness: number): void {
    this.voidness = voidness;
    this.skin?.set(voidness);
  }

  private teleport(x: number, y: number): void {
    poof(this.bodyPoint(), this.unit, HOP_BURST, PORTAL);
    if (this.reduced) return;
    this.away = x !== 0 || y !== 0;
    this.blinkAt = this.progress;
    this.viewer.canvas.style.transform = this.away
      ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      : "";
    const arrival = this.bodyPoint();
    poof(arrival, this.unit, HOP_BURST, PORTAL);
    if (this.away) {
      flinchOthers(this.username, arrival, 30 * this.unit, 0.35);
    }
  }

  private updateBlink(): void {
    const hidden = this.progress - this.blinkAt < BLINK_SECONDS;
    this.viewer.canvas.style.visibility = hidden ? "hidden" : "";
  }

  private drift(): void {
    const now = performance.now();
    if (now - this.lastParticle < PARTICLE_EVERY_MS) return;
    this.lastParticle = now;
    const at = this.bodyPoint();
    fx.emit({
      x: at.x + rand(-6, 6) * this.unit,
      y: at.y + rand(-14, 14) * this.unit,
      vx: rand(-4, 4) * this.unit,
      vy: rand(-8, 2) * this.unit,
      drag: 1.5,
      life: rand(0.6, 1),
      size: rand(1.4, 2.2) * this.unit,
      sizeEnd: 0.6 * this.unit,
      colors: PORTAL,
      alpha: 0.9,
    });
  }
}
