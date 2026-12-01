import { PlayerObject } from "skinview3d";
import {
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  Plane,
  PlaneGeometry,
  Vector3,
  type Material,
} from "three";
import { clamp } from "@/lib/math";
import { prefersReducedMotion } from "@/lib/motion";
import { TeamEffect, type EffectContext } from "./core/effect";
import {
  bump,
  easeInBack,
  easeInOutCubic,
  easeInOutSine,
  easeOutBack,
  easeOutElastic,
  lerp,
  shortestAngle,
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
  symmetric,
  type Joints,
  type Pose,
} from "./core/pose";
import { flinchOthers } from "./core/reactions";
import {
  groundPoint,
  pixelsPerUnit,
  toViewport,
  visibleBox,
  type Point,
} from "./core/screen";
import { stage } from "./core/stage";
import { BASE_BLEED, type Bleed } from "./core/view";

const FLOOR_Y = -16;
const BODY_HEIGHT = 32;
const PORTAL_GAP = 46;
const PORTAL_RADIUS = 21;
const PORTAL_MIN_RADIUS = 17;
const EDGE_MARGIN_PX = 6;
const PORTAL_TEXTURE_SIZE = 42;
const PORTAL_DEPTH = 0.8;
const PORTAL_SPIN = 1.8;
const PORTAL_LIFT = 0.15;
const OPEN_SECONDS = 0.3;
const CLOSE_SECONDS = 0.2;
const DROP_AT = 0.85;
const FALL_GRAVITY = 240;
const TERMINAL_SPEED = 58;
const EMOTE_BLEND_SECONDS = 0.32;
const FIRST_LOOPED_EMOTE = 2;
const MIN_LANDING_RUN = 18;
const FLOOR_CLOSE_FROM = 12;
const FLOOR_CLOSE_UNTIL = 3;
const UPRIGHT_SECONDS = 0.3;
const LANDING_SECONDS = 0.5;
const STAND_DOWN_SECONDS = 0.4;
const FALL_BLEED: Bleed = { x: 2.6, y: 2.7 };
const HALF_TURN = Math.PI;
const FULL_TURN = Math.PI * 2;

const PART_NAMES = [
  "head",
  "body",
  "leftArm",
  "rightArm",
  "leftLeg",
  "rightLeg",
] as const;

const RIM = "#dcd0f8";
const RIM_SHADE = "#6a4fb0";
const SWIRL = ["#3d2a80", "#22154d"] as const;
const ABYSS = "#0b0618";

type Turn = { x: number; y: number; z: number };

type Emote = {
  seconds: number;
  frame: (time: number, progress: number) => { pose: Joints; turn: Turn };
};

type Mode = "play" | "standDown" | "approach" | "land";

const HANG = symmetric({ headX: 0.75, armZ: 0.5, legZ: 0.04, posY: 0.6 });
const GULP = symmetric({ headX: -0.08, armZ: 0.85, legZ: 0.06, posY: 0.9 });

const NO_TURN: Turn = { x: 0, y: 0, z: 0 };

const EMOTES: readonly Emote[] = [
  {
    seconds: 1.5,
    frame: (time) => ({
      pose: joints({
        headX: -0.45,
        headZ: Math.sin(time * 9) * 0.12,
        leftArmX: HALF_TURN + Math.sin(time * 19) * 0.55,
        rightArmX: HALF_TURN - Math.sin(time * 19) * 0.55,
        leftArmZ: 0.3,
        rightArmZ: -0.3,
        leftLegX: Math.sin(time * 15) * 0.7,
        rightLegX: -Math.sin(time * 15) * 0.7,
      }),
      turn: { x: 0, y: 0, z: Math.sin(time * 8) * 0.14 },
    }),
  },
  {
    seconds: 1.3,
    frame: (time, progress) => ({
      pose: joints({
        headX: -0.1,
        headY: Math.sin(progress * FULL_TURN) * 0.9,
        leftArmZ: 0.9,
        rightArmZ: -0.9,
        leftLegX: 0.12 + Math.sin(time * 4) * 0.08,
        rightLegX: -0.1 - Math.sin(time * 4) * 0.08,
      }),
      turn: NO_TURN,
    }),
  },
  {
    seconds: 1.7,
    frame: (time) => ({
      pose: joints({
        headZ: -0.2,
        leftArmZ: 0.3,
        rightArmZ: -2.5 + Math.sin(time * 12) * 0.38,
        leftLegX: 0.25,
        rightLegX: -0.15,
        rightLegZ: -0.1,
      }),
      turn: { x: 0, y: 0, z: -0.12 },
    }),
  },
  {
    seconds: 1.9,
    frame: (time) => ({
      pose: joints({
        headX: -1,
        leftArmX: -0.5,
        rightArmX: -0.5,
        leftArmZ: 0.78 + Math.sin(time * 6) * 0.06,
        rightArmZ: -0.78 - Math.sin(time * 6) * 0.06,
        leftLegX: 0.6,
        rightLegX: 0.6,
        leftLegZ: 0.35,
        rightLegZ: -0.35,
      }),
      turn: {
        x: HALF_TURN / 2 + Math.sin(time * 3) * 0.14,
        y: 0,
        z: HALF_TURN / 2,
      },
    }),
  },
  {
    seconds: 1.5,
    frame: (_time, progress) => ({
      pose: joints({
        headX: 0.55,
        bodyX: 0.1,
        leftArmX: -1.15,
        rightArmX: -1.15,
        leftArmZ: -0.2,
        rightArmZ: 0.2,
        leftLegX: -1.5,
        rightLegX: -1.5,
      }),
      turn: { x: FULL_TURN * 2 * easeInOutSine(progress), y: 0, z: 0 },
    }),
  },
  {
    seconds: 2.1,
    frame: (time) => ({
      pose: joints({
        headX: 0.06,
        leftArmX: -0.5,
        rightArmX: -0.5,
        leftArmZ: 0.55,
        rightArmZ: -0.55,
        leftLegX: -1.45,
        rightLegX: -1.45,
        leftLegZ: 0.55,
        rightLegZ: -0.55,
      }),
      turn: { x: -0.08, y: Math.sin(time * 1.6) * 0.35, z: 0 },
    }),
  },
  {
    seconds: 2.1,
    frame: (time) => ({
      pose: joints({
        headZ: 0.45,
        headY: 0.15,
        rightArmX: -2.75,
        rightArmZ: -0.1,
        leftArmX: 0.15,
        leftArmZ: 0.12,
        leftLegX: -0.75 + Math.sin(time * 2.2) * 0.12,
        rightLegX: 0.08,
      }),
      turn: { x: 0, y: 0, z: 1.45 },
    }),
  },
  {
    seconds: 1.5,
    frame: (time) => ({
      pose: joints({
        headX: -0.3,
        leftArmX: HALF_TURN,
        rightArmX: HALF_TURN,
        leftArmZ: -0.12,
        rightArmZ: 0.12,
        leftLegX: Math.sin(time * 12) * 0.14,
        rightLegX: -Math.sin(time * 12) * 0.14,
      }),
      turn: { x: 0, y: 0, z: HALF_TURN },
    }),
  },
];

function portalTexture(): CanvasTexture {
  const size = PORTAL_TEXTURE_SIZE;
  const half = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x + 0.5 - half;
        const dy = y + 0.5 - half;
        const radius = Math.hypot(dx, dy) / half;
        if (radius > 1) continue;
        const arm =
          (Math.atan2(dy, dx) / FULL_TURN + radius * 1.5 + 2) % (1 / 3);
        if (radius > 0.92) ctx.fillStyle = RIM;
        else if (radius > 0.86) ctx.fillStyle = RIM_SHADE;
        else if (arm < 0.07) ctx.fillStyle = SWIRL[0];
        else if (arm < 0.13) ctx.fillStyle = SWIRL[1];
        else ctx.fillStyle = ABYSS;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

function skinMaterials(player: PlayerObject): Material[] {
  const found = new Set<Material>();
  player.skin.traverse((node) => {
    if (node instanceof Mesh && !Array.isArray(node.material)) {
      found.add(node.material);
    }
  });
  return [...found];
}

function mixTurn(from: Turn, to: Turn, weight: number): Turn {
  return {
    x: from.x + shortestAngle(from.x, to.x) * weight,
    y: from.y + shortestAngle(from.y, to.y) * weight,
    z: from.z + shortestAngle(from.z, to.z) * weight,
  };
}

export class VoidEffect extends TeamEffect {
  private readonly unit: number;
  private readonly radius: number;
  private readonly reduced = prefersReducedMotion();
  private readonly twin = new PlayerObject();
  private readonly texture = portalTexture();
  private readonly geometry = new PlaneGeometry(2, 2);
  private readonly portalMaterial = new MeshBasicMaterial({
    map: this.texture,
    alphaTest: 0.5,
    side: DoubleSide,
  });
  private readonly floorDisc = new Mesh(this.geometry, this.portalMaterial);
  private readonly ceilingDisc = new Mesh(this.geometry, this.portalMaterial);
  private readonly floorPortal = new Group();
  private readonly ceilingPortal = new Group();
  private readonly bodyMaterials: Material[];
  private mode: Mode = "play";
  private modeStart = 0;
  private flinched = false;
  private fallSpeed = 0;
  private fallen = 0;
  private emoteIndex = 0;
  private emoteStart = 0;
  private fromPose: Joints = REST_JOINTS;
  private fromTurn: Turn = NO_TURN;
  private shownPose: Joints = REST_JOINTS;
  private shownTurn: Turn = NO_TURN;
  private runLeft = 0;
  private stopPose: Pose | null = null;
  private stopOpen = 0;

  constructor(context: EffectContext) {
    super(context);
    const viewer = this.viewer;
    const player = viewer.playerObject;
    const wrapper = viewer.playerWrapper;

    this.setBleed(FALL_BLEED);
    this.unit = pixelsPerUnit(viewer);

    const rect = viewer.canvas.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    const box = visibleBox(viewer.canvas);
    this.radius = clamp(
      (Math.min(center - box.left, box.right - center) - EDGE_MARGIN_PX) /
        this.unit,
      PORTAL_MIN_RADIUS,
      PORTAL_RADIUS,
    );

    wrapper.updateMatrixWorld(true);
    const floor = wrapper.localToWorld(new Vector3(0, FLOOR_Y, 0)).y;
    const ceiling = wrapper.localToWorld(
      new Vector3(0, FLOOR_Y + PORTAL_GAP, 0),
    ).y;
    const planes = [
      new Plane(new Vector3(0, 1, 0), -floor),
      new Plane(new Vector3(0, -1, 0), ceiling),
    ];

    this.twin.skin.map = player.skin.map;
    this.twin.skin.modelType = player.skin.modelType;
    this.twin.cape.visible = false;
    this.twin.position.y = PORTAL_GAP;
    wrapper.add(this.twin);

    this.bodyMaterials = [
      ...skinMaterials(player),
      ...skinMaterials(this.twin),
    ];
    for (const material of this.bodyMaterials) {
      material.clippingPlanes = planes;
    }
    viewer.renderer.localClippingEnabled = true;

    this.floorDisc.rotation.x = -Math.PI / 2;
    this.ceilingDisc.rotation.x = Math.PI / 2;
    this.floorPortal.add(this.floorDisc);
    this.ceilingPortal.add(this.ceilingDisc);
    this.floorPortal.position.y = FLOOR_Y + PORTAL_LIFT;
    this.ceilingPortal.position.y = FLOOR_Y + PORTAL_GAP - PORTAL_LIFT;
    wrapper.add(this.floorPortal, this.ceilingPortal);
    this.openPortals(0, 0);

    if (this.card) this.card.style.zIndex = "9999";
    stage.focus(this.username, () => this.watchPoint());
  }

  protected animate(player: PlayerObject, delta: number): void {
    const spin = this.progress * PORTAL_SPIN;
    this.floorDisc.rotation.z = spin;
    this.ceilingDisc.rotation.z = -spin;

    if (this.mode === "play") this.play(player, delta);
    else if (this.mode === "standDown") this.standDown(player);
    else if (this.mode === "approach") this.approach(player, delta);
    else this.land(player);

    this.syncTwin(player);
  }

  protected onStop(): void {
    this.stopPose = capturePose(this.viewer.playerObject);
    this.stopOpen = this.floorPortal.scale.x / this.radius;
    this.modeStart = this.progress;
    if (this.fallen === 0) {
      this.mode = "standDown";
      stage.blur(this.username);
      return;
    }
    const left = PORTAL_GAP - (this.fallen % PORTAL_GAP);
    this.runLeft = left < MIN_LANDING_RUN ? left + PORTAL_GAP : left;
    this.mode = "approach";
  }

  dispose(): void {
    stage.blur(this.username);
    const viewer = this.viewer;
    for (const material of this.bodyMaterials) material.clippingPlanes = [];
    viewer.renderer.localClippingEnabled = false;
    viewer.playerWrapper.remove(
      this.twin,
      this.floorPortal,
      this.ceilingPortal,
    );
    for (const material of skinMaterials(this.twin)) material.dispose();
    this.twin.skin.traverse((node) => {
      if (node instanceof Mesh) node.geometry.dispose();
    });
    this.geometry.dispose();
    this.portalMaterial.dispose();
    this.texture.dispose();
    resetPlayer(viewer.playerObject);
    this.setBleed(BASE_BLEED);
    if (this.card) this.card.style.zIndex = "";
  }

  private openPortals(floor: number, ceiling: number): void {
    this.floorPortal.visible = floor > 0.01;
    this.ceilingPortal.visible = ceiling > 0.01;
    const floorSize = Math.max(floor, 0.01) * this.radius;
    const ceilingSize = Math.max(ceiling, 0.01) * this.radius;
    this.floorPortal.scale.set(floorSize, 1, floorSize * PORTAL_DEPTH);
    this.ceilingPortal.scale.set(ceilingSize, 1, ceilingSize * PORTAL_DEPTH);
  }

  private depth(): number {
    return this.fallen % PORTAL_GAP;
  }

  private watchPoint(): Point {
    const emerging = this.depth() > BODY_HEIGHT / 2;
    const body = emerging ? this.twin : this.viewer.playerObject;
    return toViewport(this.viewer, body.skin.head, 0, 4, 0);
  }

  private syncTwin(player: PlayerObject): void {
    const twin = this.twin;
    for (const name of PART_NAMES) {
      twin.skin[name].rotation.copy(player.skin[name].rotation);
    }
    twin.rotation.copy(player.rotation);
    twin.scale.copy(player.scale);
    twin.position.set(
      player.position.x,
      player.position.y + PORTAL_GAP,
      player.position.z,
    );
    twin.visible = this.fallen > 0 && this.mode !== "land";
  }

  private fall(delta: number): void {
    this.fallSpeed = Math.min(
      this.fallSpeed + FALL_GRAVITY * delta,
      TERMINAL_SPEED,
    );
    this.fallen += this.fallSpeed * delta;
  }

  private place(player: PlayerObject, pose: Joints, turn: Turn): void {
    applyJoints(player, pose);
    player.rotation.set(turn.x, turn.y, turn.z);
    player.position.y = pose.posY - this.depth();
    this.shownPose = pose;
    this.shownTurn = turn;
  }

  private play(player: PlayerObject, delta: number): void {
    const time = this.progress;
    const open = easeOutBack(span(time, 0, OPEN_SECONDS));
    this.openPortals(open, open);

    if (!this.flinched && time >= OPEN_SECONDS * 0.5) {
      this.flinched = true;
      flinchOthers(
        this.username,
        groundPoint(this.viewer),
        30 * this.unit,
        0.35,
      );
    }

    if (time < DROP_AT || this.reduced) {
      this.place(player, this.hang(time), NO_TURN);
      return;
    }

    if (this.fallSpeed === 0) {
      this.fromPose = this.shownPose;
      this.emoteStart = time;
    }
    this.fall(delta);
    let emote = EMOTES[this.emoteIndex];
    if (time - this.emoteStart >= emote.seconds) {
      this.fromPose = this.shownPose;
      this.fromTurn = this.shownTurn;
      this.emoteStart = time;
      this.emoteIndex =
        this.emoteIndex + 1 < EMOTES.length
          ? this.emoteIndex + 1
          : FIRST_LOOPED_EMOTE;
      emote = EMOTES[this.emoteIndex];
    }

    const since = time - this.emoteStart;
    const frame = emote.frame(since, span(since, 0, emote.seconds));
    const weight = easeInOutCubic(span(since, 0, EMOTE_BLEND_SECONDS));
    this.place(
      player,
      mixJoints(this.fromPose, frame.pose, weight),
      mixTurn(this.fromTurn, frame.turn, weight),
    );
    player.position.x = Math.sin(time * 2.3) * 0.8;
  }

  private hang(time: number): Joints {
    const startle = easeOutBack(span(time, 0.05, 0.3));
    const gulp = easeInOutCubic(span(time, 0.48, 0.7));
    const pose = mixJoints(mixJoints(REST_JOINTS, HANG, startle), GULP, gulp);
    if (this.reduced) {
      pose.headX = 0.3 + Math.sin(time * 1.4) * 0.5;
      pose.posY = 0;
    }
    return pose;
  }

  private standDown(player: PlayerObject): void {
    const t = span(this.progress - this.modeStart, 0, STAND_DOWN_SECONDS);
    if (this.stopPose) mixToRest(player, this.stopPose, easeInOutCubic(t));
    const open = this.stopOpen * (1 - easeInBack(t));
    this.openPortals(open, open);
    if (t >= 1) this.finish();
  }

  private approach(player: PlayerObject, delta: number): void {
    const before = this.fallen;
    this.fall(delta);
    this.runLeft -= this.fallen - before;

    const upright = easeInOutCubic(
      span(this.progress - this.modeStart, 0, UPRIGHT_SECONDS),
    );
    if (this.stopPose) mixToRest(player, this.stopPose, upright);
    const brace = upright * 0.6;
    player.skin.leftArm.rotation.z += brace;
    player.skin.rightArm.rotation.z -= brace;
    player.skin.head.rotation.x += brace * 0.5;
    player.position.set(0, 0, 0);

    if (this.runLeft <= 0) {
      this.fallen = 0;
      this.mode = "land";
      this.modeStart = this.progress;
      this.stopPose = capturePose(player);
      this.openPortals(0, 1);
      dustBurst(groundPoint(this.viewer), this.unit, 12, 1);
      stage.blur(this.username);
      return;
    }

    player.position.y = -this.depth();
    this.openPortals(
      span(this.runLeft, FLOOR_CLOSE_UNTIL, FLOOR_CLOSE_FROM),
      1,
    );
  }

  private land(player: PlayerObject): void {
    const elapsed = this.progress - this.modeStart;
    const t = span(elapsed, 0, LANDING_SECONDS);
    if (this.stopPose) mixToRest(player, this.stopPose, easeInOutCubic(t));

    const squash = 0.24 * (1 - easeOutElastic(span(t, 0, 0.8)));
    const crouch = bump(span(t, 0, 0.6));
    player.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    player.position.y = FLOOR_Y * squash;
    player.skin.head.rotation.x += 0.3 * crouch;
    player.skin.leftArm.rotation.z += 0.25 * crouch;
    player.skin.rightArm.rotation.z -= 0.25 * crouch;

    this.openPortals(
      0,
      lerp(1, 0, easeInBack(span(elapsed, 0, CLOSE_SECONDS))),
    );
    if (t >= 1) this.finish();
  }
}
