import {
  PlayerAnimation,
  type PlayerObject,
  type SkinViewer,
} from "skinview3d";
import { TeamEffect, type EffectContext } from "./core/effect";
import { fx, type FxFrame } from "./core/fx-layer";
import {
  bump,
  clamp01,
  easeInBack,
  easeInCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  lerp,
  rand,
  span,
} from "./core/math";
import { poof } from "./core/particles";
import {
  applyJoints,
  capturePose,
  joints,
  mixJoints,
  mixToRest,
  resetPlayer,
  REST_JOINTS,
  symmetric,
  type Pose,
} from "./core/pose";
import { pixelsPerUnit, toViewport, type Point } from "./core/screen";
import { prefersReducedMotion } from "@/lib/motion";
import { stage, type GuestAnimation, type GuestHandle } from "./core/stage";
import { PagePull } from "./void-page";

const SUMMON_END = 0.5;
const OPEN_AT = 0.55;
const OPEN_SECONDS = 0.5;
const FIRST_PULL_AT = 1.05;
const PULL_STAGGER = 0.1;
const RESIST_SECONDS = 0.35;
const FLIGHT_SECONDS = 0.55;
const SPIT_STAGGER = 0.012;
const SPIT_SECONDS = 0.38;
const UNWIND_SECONDS = 0.45;
const CLOSE_SECONDS = 0.4;
const GUEST_MAX_SECONDS = 30;
const PAGE_PULL_AT = 2.1;
const BLACKOUT_START = 3.5;
const BLACKOUT_SECONDS = 0.6;
const LAND_AT = 3.6;
const LAND_SECONDS = 0.45;
const BLACKOUT_STARS = 70;
const DRIFT_LIFE_SECONDS = 0.8;
const PLANET_AT = 7.5;
const PLANET_DRIFT_SECONDS = 10;
const PLANET_RADIUS_UNITS = 13;
const PLANET_MAX_RADIUS_PX = 110;
const PLANET_RAMP = [
  "#0d0624",
  "#1d0f45",
  "#33186e",
  "#4f2a99",
  "#7446c4",
  "#9d72e8",
  "#c9a8ff",
] as const;
const RING = ["#3a2470", "#6b4bb3", "#a98be6"] as const;

const VOID_RADIUS_UNITS = 18;
const VOID_MAX_RADIUS_PX = 150;
const FLIGHT_SPIN = Math.PI * 3;
const REDUCED_FADE_SECONDS = 0.2;
const SWALLOWED_SCALE = 0.08;

const VOID_RAMP = [
  "#030009",
  "#0b0520",
  "#160a36",
  "#25104f",
  "#3a1a78",
] as const;
const RIM = ["#b57cff", "#d9b8ff"] as const;
const STARDUST = ["#ffffff", "#e9dcff", "#b57cff", "#6a3fc4"] as const;

const SUMMON = symmetric({
  headX: -0.35,
  bodyX: -0.1,
  armX: -0.25,
  armZ: 2.5,
  legX: 0.05,
  legZ: 0.12,
  posY: 1.4,
});

const BRACE = joints({
  headX: 0.2,
  bodyX: 0.32,
  leftArmX: -1.6,
  leftArmZ: 0.5,
  rightArmX: -1.6,
  rightArmZ: -0.5,
  leftLegX: -0.45,
  rightLegX: 0.35,
  posY: -1.4,
});

const STANDING = joints({ headX: -0.08 });

const FLAIL = symmetric({
  headX: -0.4,
  bodyX: -0.2,
  armX: -2.6,
  armZ: 0.9,
  legX: 0.4,
  legZ: 0.3,
  posY: 0.6,
});

type Anchor = { dx: number; dy: number };

function cellHash(x: number, y: number): number {
  const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return hash - Math.floor(hash);
}

class SwallowedAnimation extends PlayerAnimation implements GuestAnimation {
  private readonly viewer: SkinViewer;
  private readonly card: HTMLElement | null;
  private readonly body: Anchor | null;
  private readonly side: -1 | 1;
  private readonly getCenter: () => Point | null;
  private readonly onArrive: () => void;
  private readonly done: () => void;
  private arrived = false;
  private spitAt: number | null = null;
  private spitFrom: number | null = null;
  private flight = 0;
  private readonly reduced = prefersReducedMotion();

  constructor(options: {
    viewer: SkinViewer;
    card: HTMLElement | null;
    getCenter: () => Point | null;
    onArrive: () => void;
    done: () => void;
  }) {
    super();
    this.viewer = options.viewer;
    this.card = options.card;
    this.getCenter = options.getCenter;
    this.onArrive = options.onArrive;
    this.done = options.done;

    const canvas = this.viewer.canvas;
    const body = toViewport(this.viewer, this.viewer.playerWrapper, 0, 0, 0);
    const rect = canvas.getBoundingClientRect();
    const originX = ((body.x - rect.left) / rect.width) * 100;
    const originY = ((body.y - rect.top) / rect.height) * 100;
    canvas.style.transformOrigin = `${originX.toFixed(2)}% ${originY.toFixed(2)}%`;

    const cardRect = this.card?.getBoundingClientRect();
    this.body = cardRect
      ? { dx: body.x - cardRect.left, dy: body.y - cardRect.top }
      : null;
    const center = this.getCenter();
    this.side = center && center.x < body.x ? -1 : 1;
  }

  spitOut(delay: number): void {
    if (this.spitAt !== null) return;
    this.spitAt = this.progress + delay;
  }

  dispose(): void {
    const canvas = this.viewer.canvas;
    canvas.style.transform = "";
    canvas.style.transformOrigin = "";
    canvas.style.visibility = "";
    canvas.style.opacity = "";
    if (this.card) this.card.style.zIndex = "";
  }

  protected animate(player: PlayerObject): void {
    if (this.spitAt === null || this.progress < this.spitAt) this.pull(player);
    else this.spit(player);
    if (this.progress >= GUEST_MAX_SECONDS) this.done();
  }

  private pull(player: PlayerObject): void {
    if (this.arrived) return;
    if (this.reduced) {
      this.fadeOut(player);
      return;
    }
    const time = this.progress;
    const brace = easeOutBack(span(time, 0, 0.2));
    const shiver = Math.sin(time * 70) * 0.06 * brace;
    const flight = span(time, RESIST_SECONDS, RESIST_SECONDS + FLIGHT_SECONDS);

    let pose = mixJoints(REST_JOINTS, BRACE, brace);
    pose = mixJoints(pose, FLAIL, easeOutCubic(span(flight, 0, 0.3)));
    pose.bodyZ = -this.side * 0.25 * brace * (1 - flight);
    pose.headY = this.side * 0.6 * brace;
    pose.leftArmZ += shiver;
    pose.rightArmZ -= shiver;
    applyJoints(player, pose);
    player.position.x = shiver * 4 * (1 - flight);
    player.rotation.z = this.side * FLIGHT_SPIN * easeInCubic(flight);

    this.setFlight(flight);
    if (flight >= 1 && !this.arrived) {
      this.arrived = true;
      this.onArrive();
    }
  }

  private fadeOut(player: PlayerObject): void {
    const time = this.progress;
    const brace = easeOutCubic(span(time, 0, 0.2));
    applyJoints(player, mixJoints(REST_JOINTS, BRACE, brace));
    const fade = span(
      time,
      RESIST_SECONDS,
      RESIST_SECONDS + REDUCED_FADE_SECONDS,
    );
    const canvas = this.viewer.canvas;
    canvas.style.opacity = (1 - fade).toFixed(3);
    canvas.style.visibility = fade >= 1 ? "hidden" : "";
    if (fade >= 1) {
      this.arrived = true;
      this.onArrive();
    }
  }

  private spit(player: PlayerObject): void {
    if (this.reduced) {
      const canvas = this.viewer.canvas;
      canvas.style.opacity = "";
      canvas.style.visibility = "";
      applyJoints(player, REST_JOINTS);
      this.done();
      return;
    }
    this.spitFrom ??= this.flight;
    const t = span(this.progress - (this.spitAt ?? 0), 0, SPIT_SECONDS);
    const flight = this.spitFrom * (1 - easeOutCubic(t));
    const pose = mixJoints(REST_JOINTS, FLAIL, 1 - easeInOutCubic(t));
    applyJoints(player, pose);
    player.rotation.z = -this.side * FLIGHT_SPIN * 0.5 * (1 - easeOutCubic(t));
    this.setFlight(flight);
    if (t >= 1) {
      player.rotation.z = 0;
      this.done();
    }
  }

  private setFlight(flight: number): void {
    this.flight = flight;
    const canvas = this.viewer.canvas;
    if (flight <= 0 || !this.body || !this.card) {
      canvas.style.transform = "";
      canvas.style.visibility = "";
      if (this.card) this.card.style.zIndex = "";
      return;
    }
    const center = this.getCenter();
    if (!center) return;
    const rect = this.card.getBoundingClientRect();
    const from = { x: rect.left + this.body.dx, y: rect.top + this.body.dy };
    const travel = easeInCubic(flight);
    const x = (center.x - from.x) * travel;
    const y = (center.y - from.y) * travel - bump(flight) * 26;
    const scale = lerp(1, SWALLOWED_SCALE, easeInCubic(flight));
    canvas.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)})`;
    canvas.style.visibility = flight >= 1 ? "hidden" : "";
    this.card.style.zIndex = flight >= 1 ? "" : "9999";
  }
}

type Victim = {
  at: number;
  card: HTMLElement;
  guest: SwallowedAnimation | null;
  handle: GuestHandle | null;
};

export class VoidEffect extends TeamEffect {
  private readonly unit: number;
  private readonly radius: number;
  private readonly center: Anchor | null;
  private readonly victims: Victim[] = [];
  private opened = false;
  private stopPose: Pose | null = null;
  private closeFrom: number | null = null;
  private pulse = 0;
  private painting = true;
  private page: PagePull | null = null;
  private pagePulled = false;

  constructor(context: EffectContext) {
    super(context);
    this.unit = pixelsPerUnit(this.viewer);
    this.radius = Math.min(VOID_RADIUS_UNITS * this.unit, VOID_MAX_RADIUS_PX);

    const root = stage.root;
    if (root) {
      const rect = root.getBoundingClientRect();
      this.center = { dx: rect.width / 2, dy: rect.height * 0.42 };
    } else {
      this.center = null;
    }

    const here = this.card?.getBoundingClientRect();
    const voidPoint = this.voidCenter();
    if (here && voidPoint) {
      const members = stage
        .others(this.username)
        .flatMap((member) =>
          member.card && !member.isBusy()
            ? [{ member, card: member.card }]
            : [],
        )
        .map((entry) => {
          const rect = entry.card.getBoundingClientRect();
          const distance = Math.hypot(
            rect.left + rect.width / 2 - voidPoint.x,
            rect.top + rect.height / 2 - voidPoint.y,
          );
          return { ...entry, distance };
        })
        .sort((a, b) => a.distance - b.distance);
      members.forEach(({ card }, index) => {
        this.victims.push({
          at: FIRST_PULL_AT + index * PULL_STAGGER,
          card,
          guest: null,
          handle: null,
        });
      });
    }

    if (this.card) this.card.style.zIndex = "10000";
    stage.focus(this.username, () => this.voidCenter());
    fx.paint(this.paint);
  }

  protected animate(player: PlayerObject): void {
    if (this.stoppedAt === null) this.play(player);
    else this.unwind(player);
  }

  protected onStop(): void {
    this.stopPose = capturePose(this.viewer.playerObject);
    stage.blur(this.username);
    this.spitEveryone();
    this.page?.restore();
    this.closeFrom ??= performance.now();
  }

  dispose(): void {
    stage.blur(this.username);
    if (this.stoppedAt === null) {
      for (const victim of this.victims) victim.handle?.cancel();
    }
    this.page?.cancel();
    this.page = null;
    this.closeFrom ??= performance.now();
    if (this.card) this.card.style.zIndex = "";
    resetPlayer(this.viewer.playerObject);
  }

  private voidCenter(): Point | null {
    const root = stage.root;
    if (!root || !this.center) return null;
    const rect = root.getBoundingClientRect();
    return { x: rect.left + this.center.dx, y: rect.top + this.center.dy };
  }

  private spitEveryone(): void {
    this.victims.forEach((victim, index) => {
      victim.guest?.spitOut(index * SPIT_STAGGER);
    });
  }

  private play(player: PlayerObject): void {
    const time = this.progress;
    const summon = easeOutBack(span(time, 0, SUMMON_END));
    const land = easeInOutCubic(span(time, LAND_AT, LAND_AT + LAND_SECONDS));
    const pose = mixJoints(
      mixJoints(REST_JOINTS, SUMMON, summon),
      STANDING,
      land,
    );

    const sway = Math.sin(time * 4) * summon;
    pose.leftArmZ += sway * 0.18;
    pose.rightArmZ += sway * 0.18;
    pose.posY += Math.sin(time * 2.6) * 0.5 * summon;
    const voidPoint = this.voidCenter();
    const rect = this.viewer.canvas.getBoundingClientRect();
    if (voidPoint) {
      const toward = Math.sign(voidPoint.x - (rect.left + rect.width / 2)) || 1;
      pose.headY = toward * 0.45 * summon * (1 - land);
    }
    pose.headY += Math.sin((time - LAND_AT) * 1.3) * 0.35 * land;
    applyJoints(player, pose);

    if (time >= OPEN_AT && !this.opened) this.open();
    if (time >= PAGE_PULL_AT && !this.pagePulled) this.pullPage();

    for (const victim of this.victims) {
      if (!victim.guest && time >= victim.at && victim.at >= 0)
        this.grab(victim);
    }
  }

  private open(): void {
    this.opened = true;
    fx.flash("#1a0b3a", 0.35, 0.4);
    stage.shake(3, 320);
  }

  private pullPage(): void {
    this.pagePulled = true;
    const center = this.voidCenter();
    if (!center || !this.card || prefersReducedMotion()) return;
    this.page = new PagePull(center, this.card);
  }

  private grab(victim: Victim): void {
    victim.at = -1;
    const member = stage
      .others(this.username)
      .find((candidate) => candidate.card === victim.card);
    if (!member) return;
    victim.handle = member.playGuest((viewer, done) => {
      const guest = new SwallowedAnimation({
        viewer,
        card: victim.card,
        getCenter: () => this.voidCenter(),
        onArrive: () => this.swallow(),
        done: () => {
          if (victim.guest === guest) victim.guest = null;
          done();
        },
      });
      victim.guest = guest;
      return guest;
    });
  }

  private swallow(): void {
    this.pulse = performance.now();
    const at = this.voidCenter();
    const late = this.progress >= BLACKOUT_START - DRIFT_LIFE_SECONDS;
    if (at && !late) poof(at, this.unit * 0.8, 8, STARDUST);
  }

  private unwind(player: PlayerObject): void {
    const t = span(this.progress - (this.stoppedAt ?? 0), 0, UNWIND_SECONDS);
    if (this.stopPose) mixToRest(player, this.stopPose, easeInOutCubic(t));
    const closed =
      this.closeFrom !== null &&
      performance.now() - this.closeFrom >= CLOSE_SECONDS * 1000;
    if (t >= 1 && (closed || !this.opened)) this.finish();
  }

  private paint = (ctx: CanvasRenderingContext2D, frame: FxFrame): boolean => {
    if (!this.painting) return false;
    const now = frame.now;
    const closing =
      this.closeFrom === null
        ? 0
        : clamp01((now - this.closeFrom) / 1000 / CLOSE_SECONDS);
    const center = this.voidCenter();
    if (closing >= 1 || !center) {
      this.painting = closing < 1 && !!center;
      return this.painting;
    }
    const time = this.stoppedAt ?? this.progress;

    const open = easeOutBack(span(time, OPEN_AT, OPEN_AT + OPEN_SECONDS), 1.6);
    const close = 1 - easeInBack(closing);
    const gulp = 1 + 0.12 * bump(clamp01((now - this.pulse) / 260));
    const radius = this.radius * open * close * gulp;
    const blackout =
      easeInOutCubic(
        span(time, BLACKOUT_START, BLACKOUT_START + BLACKOUT_SECONDS),
      ) * close;

    if (radius >= 2 && blackout < 1)
      this.drawVortex(ctx, center, radius, frame);
    if (blackout > 0) this.drawBlackout(ctx, frame, blackout);
    if (blackout >= 1 && time >= PLANET_AT) this.drawPlanet(ctx, frame, time);

    const swallowing =
      open >= 1 &&
      this.stoppedAt === null &&
      this.closeFrom === null &&
      time < BLACKOUT_START - DRIFT_LIFE_SECONDS;
    if (swallowing) this.drawIn(center, radius);
    return true;
  };

  private drawVortex(
    ctx: CanvasRenderingContext2D,
    center: Point,
    radius: number,
    frame: FxFrame,
  ): void {
    const cell = Math.max(2, Math.round(this.unit));
    const reach = Math.ceil(radius / cell);
    const spin = frame.now / 420;
    for (let gy = -reach; gy <= reach; gy++) {
      for (let gx = -reach; gx <= reach; gx++) {
        const dx = (gx + 0.5) * cell;
        const dy = (gy + 0.5) * cell;
        const d = Math.hypot(dx, dy) / radius;
        if (d > 1 + (cellHash(gx, gy) - 0.5) * 0.12) continue;

        const angle = Math.atan2(dy, dx);
        const arms = (angle * 3 + d * 7 - spin * 3) / (Math.PI * 2);
        const band = arms - Math.floor(arms);
        let color: string;
        if (d > 0.86) {
          color = RIM[cellHash(gx + Math.floor(spin * 6), gy) > 0.5 ? 0 : 1];
        } else {
          const depth = Math.min(
            VOID_RAMP.length - 1,
            Math.floor(d * (VOID_RAMP.length - 1) + (band < 0.28 ? 1 : 0)),
          );
          color = VOID_RAMP[depth];
          const star = cellHash(gx * 3 + 7, gy * 5 + 3);
          if (star > 0.965 && Math.sin(frame.now / 1100 + star * 40) > -0.3) {
            color = star > 0.985 ? "#ffffff" : "#d9c2ff";
          }
        }
        ctx.fillStyle = color;
        ctx.fillRect(
          Math.round(center.x + gx * cell),
          Math.round(center.y + gy * cell),
          cell,
          cell,
        );
      }
    }
  }

  private drawBlackout(
    ctx: CanvasRenderingContext2D,
    frame: FxFrame,
    amount: number,
  ): void {
    ctx.globalAlpha = amount;
    ctx.fillStyle = VOID_RAMP[0];
    ctx.fillRect(0, 0, frame.width, frame.height);
    const size = Math.max(2, Math.round(this.unit * 0.8));
    for (let index = 0; index < BLACKOUT_STARS; index++) {
      const period = 6000 + cellHash(index, 3) * 6000;
      const phase = cellHash(index, 4) * Math.PI * 2;
      const twinkle =
        0.35 +
        0.65 *
          (0.5 + 0.5 * Math.sin((frame.now / period) * Math.PI * 2 + phase));
      ctx.globalAlpha = amount * twinkle;
      ctx.fillStyle = index % 5 === 0 ? "#b57cff" : "#e9dcff";
      ctx.fillRect(
        Math.round(cellHash(index, 1) * frame.width),
        Math.round(cellHash(index, 2) * frame.height),
        size,
        size,
      );
    }
    ctx.globalAlpha = 1;
  }

  private drawPlanet(
    ctx: CanvasRenderingContext2D,
    frame: FxFrame,
    time: number,
  ): void {
    const drift = easeOutCubic(
      span(time, PLANET_AT, PLANET_AT + PLANET_DRIFT_SECONDS),
    );
    const radius = Math.min(
      PLANET_RADIUS_UNITS * this.unit * 1.6,
      PLANET_MAX_RADIUS_PX,
    );
    const cx = lerp(frame.width + radius * 2.2, frame.width * 0.74, drift);
    const cy = lerp(frame.height * 0.22, frame.height * 0.3, drift);
    const cell = Math.max(2, Math.round(this.unit));
    const reach = Math.ceil((radius * 1.9) / cell);
    const turn = time * 0.12;
    const tilt = -0.38;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);

    const ring = (front: boolean) => {
      for (let gy = -reach; gy <= reach; gy++) {
        for (let gx = -reach; gx <= reach; gx++) {
          const x = (gx + 0.5) * cell;
          const y = (gy + 0.5) * cell;
          const rx = x * cosT + y * sinT;
          const ry = (-x * sinT + y * cosT) / 0.28;
          const d = Math.hypot(rx, ry) / radius;
          if (d < 1.35 || d > 1.85) continue;
          const isFront = ry > 0;
          if (isFront !== front) continue;
          if (!front && Math.hypot(x, y) < radius) continue;
          const band = Math.floor((d - 1.35) / 0.17);
          ctx.fillStyle = RING[Math.min(band, RING.length - 1)];
          ctx.fillRect(
            Math.round(cx + gx * cell),
            Math.round(cy + gy * cell),
            cell,
            cell,
          );
        }
      }
    };

    ring(false);
    for (let gy = -reach; gy <= reach; gy++) {
      for (let gx = -reach; gx <= reach; gx++) {
        const nx = ((gx + 0.5) * cell) / radius;
        const ny = ((gy + 0.5) * cell) / radius;
        const r2 = nx * nx + ny * ny;
        if (r2 > 1) continue;
        const nz = Math.sqrt(1 - r2);
        const light = clamp01(-nx * 0.7 - ny * 0.35 + nz * 0.62);
        const latitude = Math.asin(ny);
        const longitude = Math.atan2(nx, nz) + turn;
        const bands =
          Math.sin(latitude * 9 + Math.sin(longitude * 2) * 0.6) * 0.5 +
          (cellHash(Math.floor(longitude * 6), Math.floor(latitude * 10)) -
            0.5) *
            0.5;
        const shade = Math.round(light * (PLANET_RAMP.length - 2) + bands);
        ctx.fillStyle =
          PLANET_RAMP[Math.max(0, Math.min(PLANET_RAMP.length - 1, shade))];
        ctx.fillRect(
          Math.round(cx + gx * cell),
          Math.round(cy + gy * cell),
          cell,
          cell,
        );
      }
    }
    ring(true);
  }

  private drawIn(center: Point, radius: number): void {
    if (Math.random() > 0.5) return;
    const angle = rand(0, Math.PI * 2);
    const distance = radius * rand(1.4, 2.4);
    const x = center.x + Math.cos(angle) * distance;
    const y = center.y + Math.sin(angle) * distance;
    const life = rand(0.45, DRIFT_LIFE_SECONDS - 0.05);
    fx.emit({
      x,
      y,
      vx: (center.x - x) / life,
      vy: (center.y - y) / life,
      life,
      size: rand(0.7, 1.3) * this.unit,
      sizeEnd: 0.3 * this.unit,
      colors: STARDUST,
      fadeFrom: 0.5,
    });
  }
}
