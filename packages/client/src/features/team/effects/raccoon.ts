import { PlayerAnimation, type PlayerObject } from "skinview3d";
import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  NearestFilter,
} from "three";
import { TeamEffect, type EffectContext } from "./core/effect";
import { fx } from "./core/fx-layer";
import {
  bump,
  clamp01,
  easeInOutCubic,
  easeInOutSine,
  easeOutBack,
  lerp,
  rand,
  span,
} from "./core/math";
import { dustBurst } from "./core/particles";
import { resetPlayer } from "./core/pose";
import {
  groundPoint,
  headPoint,
  pixelsPerUnit,
  toViewport,
  type Point,
} from "./core/screen";
import { SkinDissolve } from "./core/skin-dissolve";
import {
  stage,
  type GuestAnimation,
  type GuestHandle,
  type StageMember,
} from "./core/stage";

const TRANSFORM_SECONDS = 0.55;
const FIRST_CYCLE_AT = 0.95;
const SCURRY_END = 0.75;
const SNIFF_END = 1.3;
const DIG_END = 2.5;
const SIT_SECONDS = 0.32;
const BITES = [3.5, 4.4, 5.3] as const;
const BITE_SIZES = [1, 0.72, 0.45, 0] as const;
const ALERT_START = 3.85;
const ALERT_END = 4.2;
const EAT_END = 6;
const MOURN_END = 6.45;
const DROP_SECONDS = 0.3;
const CYCLE_SECONDS = 6.95;
const RETURN_SECONDS = 0.5;
const SCURRY_RANGE = 6;
const TRAVEL_YAW = 1.35;
const REST_YAW = 0.85;
const GAIT_SPEED = 20;
const DIG_SPEED = 16;
const RUB_SPEED = 17;
const LIMB_LENGTH = 5;
const BODY_GIRTH = 1.4;
const JUNK_EVERY_MS = 110;
const DUST_EVERY_MS = 420;
const BEG_AFTER_ARRIVAL = 0.05;
const BEG_YAW = 1.1;
const TOSS_RELEASE = 1.05;
const TOSS_SECONDS = 1.9;
const FLIGHT_SECONDS = 0.65;
const FLIGHT_ARC = 12;
const GIVE_UP_AFTER = 0.5;
const ROW_TOLERANCE = 0.5;
const FUR_EDGE = [232, 232, 236] as const;

const FUR_COLOR = "#8d8e93";
const DARK_COLOR = "#2f2f34";
const LIGHT_COLOR = "#cfcec9";

const JUNK = [
  ["#ffd65c", "#d9a441", "#a8742a"],
  ["#c4caca", "#9aa1a0", "#6f7575"],
  ["#e8e8e8", "#c8c8c8", "#9a9a9a"],
  ["#e8a074", "#c2683f", "#8a4325"],
] as const;
const CRUMBS = ["#d9a566", "#b98346", "#8a5a2b"] as const;

const TAIL_SEGMENTS = [
  { width: 2.6, color: FUR_COLOR },
  { width: 3.1, color: DARK_COLOR },
  { width: 3.4, color: FUR_COLOR },
  { width: 3.3, color: DARK_COLOR },
  { width: 2.9, color: FUR_COLOR },
  { width: 2.2, color: DARK_COLOR },
] as const;
const TAIL_SEGMENT_LENGTH = 2;

const PART_NAMES = [
  "head",
  "body",
  "leftArm",
  "rightArm",
  "leftLeg",
  "rightLeg",
] as const;

type PartName = (typeof PART_NAMES)[number];
type Triple = readonly [number, number, number];
type PartSpec = { p?: Triple; r?: Triple; s?: Triple };
type Form = Float32Array;

const PART_STRIDE = 9;
const ROTATION = 3;
const ROOT_X = PART_NAMES.length * PART_STRIDE;
const ROOT_Y = ROOT_X + 1;
const ROOT_YAW = ROOT_X + 2;
const TAIL_SIZE = ROOT_X + 3;
const TAIL_PITCH = ROOT_X + 4;
const TAIL_CURL = ROOT_X + 5;
const TAIL_SWEEP = ROOT_X + 6;
const EAR_SIZE = ROOT_X + 7;
const FORM_SIZE = ROOT_X + 8;

const OFFSET: Record<PartName, number> = {
  head: 0,
  body: PART_STRIDE,
  leftArm: PART_STRIDE * 2,
  rightArm: PART_STRIDE * 3,
  leftLeg: PART_STRIDE * 4,
  rightLeg: PART_STRIDE * 5,
};

const STAND_PARTS: Record<PartName, Required<PartSpec>> = {
  head: { p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1] },
  body: { p: [0, -6, 0], r: [0, 0, 0], s: [1, 1, 1] },
  leftArm: { p: [5, -2, 0], r: [0, 0, 0.06], s: [1, 1, 1] },
  rightArm: { p: [-5, -2, 0], r: [0, 0, -0.06], s: [1, 1, 1] },
  leftLeg: { p: [1.9, -12, -0.1], r: [0, 0, 0], s: [1, 1, 1] },
  rightLeg: { p: [-1.9, -12, -0.1], r: [0, 0, 0], s: [1, 1, 1] },
};

function makeForm(
  parts: Partial<Record<PartName, PartSpec>>,
  tail: { size: number; pitch: number; curl: number; sweep: number },
  ears: number,
): Form {
  const form = new Float32Array(FORM_SIZE);
  for (const name of PART_NAMES) {
    const spec = { ...STAND_PARTS[name], ...parts[name] };
    form.set([...spec.p, ...spec.r, ...spec.s], OFFSET[name]);
  }
  form[TAIL_SIZE] = tail.size;
  form[TAIL_PITCH] = tail.pitch;
  form[TAIL_CURL] = tail.curl;
  form[TAIL_SWEEP] = tail.sweep;
  form[EAR_SIZE] = ears;
  return form;
}

const SHORT: Triple = [1, 0.5, 1];
const STOUT: Triple = [1, 1, BODY_GIRTH];

const STAND = makeForm({}, { size: 0, pitch: 0.55, curl: 0.22, sweep: 0 }, 0);

const FOURS = makeForm(
  {
    head: { p: [0, -17.5, 6.5], r: [-0.05, 0, 0] },
    body: { p: [0, -16, 0], r: [Math.PI / 2, 0, 0], s: STOUT },
    leftArm: { p: [1.4, -19, 4], r: [0, 0, 0], s: SHORT },
    rightArm: { p: [-1.4, -19, 4], r: [0, 0, 0], s: SHORT },
    leftLeg: { p: [2.4, -18, -4.2], s: SHORT },
    rightLeg: { p: [-2.4, -18, -4.2], s: SHORT },
  },
  { size: 1, pitch: 0.55, curl: 0.22, sweep: 0 },
  1,
);

const SIT = makeForm(
  {
    head: { p: [0, -11.6, 2.6], r: [0.05, 0, 0] },
    body: { p: [0, -17.3, -0.6], r: [0.45, 0, 0], s: STOUT },
    leftArm: { p: [1.4, -13.2, 3.2], r: [-1.55, 0, 0], s: SHORT },
    rightArm: { p: [-1.4, -13.2, 3.2], r: [-1.55, 0, 0], s: SHORT },
    leftLeg: { p: [2.8, -21.6, -1.6], r: [-1.45, 0, 0.3], s: SHORT },
    rightLeg: { p: [-2.8, -21.6, -1.6], r: [-1.45, 0, -0.3], s: SHORT },
  },
  { size: 1, pitch: 1.15, curl: 0.05, sweep: 0.38 },
  1,
);

function mixForms(from: Form, to: Form, weight: number): Form {
  const mixed = new Float32Array(FORM_SIZE);
  for (let index = 0; index < FORM_SIZE; index++) {
    mixed[index] = lerp(from[index], to[index], weight);
  }
  return mixed;
}

const FUR = [
  [141, 142, 147],
  [126, 127, 133],
  [154, 155, 160],
] as const;
const BELLY = [
  [204, 203, 198],
  [188, 187, 182],
] as const;
const PAW = [
  [44, 44, 49],
  [58, 58, 63],
] as const;
const LIMB_BLOCKS = [
  [0, 16],
  [40, 16],
  [16, 48],
  [32, 48],
] as const;
const OVERLAY_BLOCKS = [
  [0, 32, 56, 16],
  [0, 48, 16, 16],
  [48, 48, 16, 16],
] as const;

function raccoonSkinUrl(source: HTMLCanvasElement): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0);

  const paint = (
    palette: readonly (readonly [number, number, number])[],
    left: number,
    top: number,
    width: number,
    height: number,
  ) => {
    for (let y = top; y < top + height; y++) {
      for (let x = left; x < left + width; x++) {
        const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const shade =
          palette[Math.floor((hash - Math.floor(hash)) * palette.length)];
        ctx.fillStyle = `rgb(${shade[0]},${shade[1]},${shade[2]})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  };

  for (const [x, y, width, height] of OVERLAY_BLOCKS) {
    ctx.clearRect(x, y, width, height);
  }
  paint(FUR, 16, 16, 24, 16);
  paint(BELLY, 21, 20, 6, 12);
  for (const [x, y] of LIMB_BLOCKS) {
    paint(FUR, x, y, 16, 16);
    paint(PAW, x, y + 13, 16, 3);
    paint(PAW, x + 8, y, 4, 4);
  }
  return canvas.toDataURL("image/png");
}

function cookieTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 4;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#c98f52";
    ctx.fillRect(0, 0, 4, 4);
    ctx.fillStyle = "#a8703a";
    ctx.fillRect(0, 3, 4, 1);
    ctx.fillStyle = "#5a3418";
    ctx.fillRect(1, 0, 1, 1);
    ctx.fillRect(3, 1, 1, 1);
    ctx.fillRect(1, 2, 1, 1);
  }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

type Donor = { member: StageMember; side: -1 | 1 };

type Flight = { start: number; hand: Point };

class TossAnimation extends PlayerAnimation implements GuestAnimation {
  private readonly side: -1 | 1;
  private readonly onRelease: () => void;
  private readonly done: () => void;
  private released = false;

  constructor(side: -1 | 1, onRelease: () => void, done: () => void) {
    super();
    this.side = side;
    this.onRelease = onRelease;
    this.done = done;
  }

  protected animate(player: PlayerObject): void {
    const time = this.progress;
    const out =
      1 - easeInOutCubic(span(time, TOSS_SECONDS - 0.4, TOSS_SECONDS));
    const look = easeInOutCubic(span(time, 0, 0.3)) * out;
    const wind =
      easeInOutCubic(span(time, 0.45, 0.85)) *
      (1 - span(time, TOSS_RELEASE - 0.1, TOSS_RELEASE + 0.03));
    const swing =
      easeOutBack(span(time, TOSS_RELEASE - 0.1, TOSS_RELEASE + 0.07)) * out;
    const skin = player.skin;
    const arm = this.side > 0 ? skin.leftArm : skin.rightArm;
    const other = this.side > 0 ? skin.rightArm : skin.leftArm;

    skin.head.rotation.x = 0.4 * look;
    skin.head.rotation.y = this.side * 0.75 * look;
    skin.body.rotation.y = this.side * 0.25 * look;
    arm.rotation.x = 0.85 * wind - 1.25 * swing;
    arm.rotation.z = this.side * (0.06 + 0.5 * swing);
    other.rotation.z = -this.side * 0.06;

    if (!this.released && time >= TOSS_RELEASE) {
      this.released = true;
      this.onRelease();
    }
    if (time >= TOSS_SECONDS) this.done();
  }
}

export class RaccoonEffect extends TeamEffect {
  private readonly unit: number;
  private readonly fur: SkinDissolve | null;
  private readonly tail = new Group();
  private readonly tailJoints: Group[] = [];
  private readonly ears = new Group();
  private readonly cookie: Mesh;
  private readonly disposables: Array<{ dispose(): void }> = [];
  private shown: Form = STAND;
  private cookieSize = 0;
  private furAmount = 0;
  private bites = 0;
  private cycle = -1;
  private lastJunk = 0;
  private lastDust = 0;
  private stopForm: Form | null = null;
  private stopFur = 0;
  private stopCookie = 0;
  private side: -1 | 1 = 1;
  private fromX = 0;
  private fromYaw = REST_YAW;
  private donor: Donor | null = null;
  private asked = false;
  private toss: GuestHandle | null = null;
  private flight: Flight | null = null;
  private foundAt = Number.POSITIVE_INFINITY;

  constructor(context: EffectContext) {
    super(context);
    const viewer = this.viewer;
    const skin = viewer.playerObject.skin;
    this.unit = pixelsPerUnit(viewer);

    const url = raccoonSkinUrl(viewer.skinCanvas);
    this.fur = url
      ? new SkinDissolve(viewer, url, {
          sweep: "up",
          edge: FUR_EDGE,
          model: skin.modelType,
        })
      : null;

    const fur = this.material(FUR_COLOR);
    const dark = this.material(DARK_COLOR);
    const light = this.material(LIGHT_COLOR);

    let parent = this.tail;
    for (const segment of TAIL_SEGMENTS) {
      const joint = new Group();
      const mesh = new Mesh(
        this.geometry(segment.width, TAIL_SEGMENT_LENGTH, segment.width),
        segment.color === FUR_COLOR ? fur : dark,
      );
      mesh.position.y = -TAIL_SEGMENT_LENGTH / 2;
      joint.add(mesh);
      joint.position.y = parent === this.tail ? 0 : -TAIL_SEGMENT_LENGTH;
      parent.add(joint);
      this.tailJoints.push(joint);
      parent = joint;
    }
    this.tail.position.set(0, -6, -1.2);
    skin.body.add(this.tail);

    for (const side of [-1, 1]) {
      const ear = new Mesh(this.geometry(2.6, 2.6, 1.2), dark);
      const inner = new Mesh(this.geometry(1.4, 1.4, 0.3), light);
      inner.position.set(0, -0.2, 0.6);
      ear.add(inner);
      ear.position.set(side * 2.8, 8.9, 0);
      this.ears.add(ear);
    }
    skin.head.add(this.ears);

    const texture = cookieTexture();
    const cookieMaterial = new MeshStandardMaterial({ map: texture });
    this.disposables.push(texture, cookieMaterial);
    this.cookie = new Mesh(this.geometry(2.6, 2.6, 0.9), cookieMaterial);
    skin.add(this.cookie);

    this.apply(viewer.playerObject, STAND);
    if (this.card) this.card.style.zIndex = "9999";
    stage.focus(this.username, () => headPoint(viewer));
  }

  protected animate(player: PlayerObject): void {
    if (this.stoppedAt === null) this.play(player);
    else this.comeBack(player);
  }

  protected onStop(): void {
    this.stopForm = this.shown;
    this.stopFur = this.furAmount;
    this.stopCookie = this.cookieSize;
    this.endToss();
    stage.blur(this.username);
  }

  dispose(): void {
    stage.blur(this.username);
    this.endToss();
    const player = this.viewer.playerObject;
    this.fur?.dispose();
    this.cookieSize = 0;
    this.apply(player, STAND);
    player.skin.body.remove(this.tail);
    player.skin.head.remove(this.ears);
    player.skin.remove(this.cookie);
    for (const item of this.disposables) item.dispose();
    resetPlayer(player);
    if (this.card) this.card.style.zIndex = "";
  }

  private material(color: string): MeshStandardMaterial {
    const material = new MeshStandardMaterial({ color });
    this.disposables.push(material);
    return material;
  }

  private geometry(width: number, height: number, depth: number): BoxGeometry {
    const geometry = new BoxGeometry(width, height, depth);
    this.disposables.push(geometry);
    return geometry;
  }

  private setFur(amount: number): void {
    this.furAmount = amount;
    this.fur?.set(amount);
  }

  private apply(player: PlayerObject, form: Form): void {
    const skin = player.skin;
    for (const name of PART_NAMES) {
      const at = OFFSET[name];
      const part = skin[name];
      part.position.set(form[at], form[at + 1], form[at + 2]);
      part.rotation.set(form[at + 3], form[at + 4], form[at + 5]);
      part.scale.set(form[at + 6], form[at + 7], form[at + 8]);
    }
    player.position.x = form[ROOT_X];
    player.position.y = form[ROOT_Y];
    player.rotation.y = form[ROOT_YAW];

    const tailSize = Math.max(form[TAIL_SIZE], 0.001);
    this.tail.visible = form[TAIL_SIZE] > 0.02;
    this.tail.scale.set(tailSize, tailSize, tailSize / form[OFFSET.body + 8]);
    this.tail.rotation.x = form[TAIL_PITCH];
    for (const joint of this.tailJoints) {
      joint.rotation.x = form[TAIL_CURL];
      joint.rotation.z = form[TAIL_SWEEP];
    }
    this.tailJoints[0].rotation.set(0, 0, form[TAIL_SWEEP]);

    const earSize = Math.max(form[EAR_SIZE], 0.001);
    this.ears.visible = form[EAR_SIZE] > 0.02;
    this.ears.scale.setScalar(earSize);

    const arm = OFFSET.leftArm;
    const reach = form[arm + ROTATION];
    this.cookie.visible = this.cookieSize > 0.02;
    this.cookie.scale.setScalar(Math.max(this.cookieSize, 0.001));
    this.cookie.position.set(
      0,
      form[arm + 1] - Math.cos(reach) * LIMB_LENGTH,
      form[arm + 2] - Math.sin(reach) * LIMB_LENGTH + 0.7,
    );
    this.shown = form;
  }

  private play(player: PlayerObject): void {
    const time = this.progress;
    const change = easeOutBack(span(time, 0.05, TRANSFORM_SECONDS), 1.3);
    this.setFur(easeInOutCubic(span(time, 0.02, TRANSFORM_SECONDS - 0.05)));

    if (time < FIRST_CYCLE_AT) {
      const form = mixForms(STAND, FOURS, change);
      form[ROOT_YAW] = REST_YAW * clamp01(change);
      form[OFFSET.head + ROTATION + 1] = -REST_YAW * 0.55 * clamp01(change);
      form[TAIL_SWEEP] += Math.sin(time * 9) * 0.1 * clamp01(change);
      this.apply(player, form);
      return;
    }

    const since = time - FIRST_CYCLE_AT;
    const cycle = Math.floor(since / CYCLE_SECONDS);
    const at = since - cycle * CYCLE_SECONDS;
    if (cycle !== this.cycle) this.beginCycle(cycle);
    if (this.donor && !this.asked && at >= SCURRY_END) this.ask(this.donor);
    if (this.flight && time >= this.flight.start + FLIGHT_SECONDS) {
      this.flight = null;
      this.foundAt = at;
    }
    if (this.donor && at >= DIG_END + GIVE_UP_AFTER) {
      this.foundAt = Math.min(this.foundAt, at);
    }

    const begging = this.donor !== null;
    const side = this.side;
    const target = side * SCURRY_RANGE;
    const heading = (target >= this.fromX ? 1 : -1) * TRAVEL_YAW;
    const facing = -side * REST_YAW;
    const sitAt = begging ? SCURRY_END + BEG_AFTER_ARRIVAL : DIG_END;
    const caught = Number.isFinite(this.foundAt)
      ? span(at, this.foundAt, this.foundAt + 0.2)
      : 0;

    const sit =
      easeOutBack(span(at, sitAt, sitAt + SIT_SECONDS), 1.2) *
      (1 - easeInOutCubic(span(at, MOURN_END, MOURN_END + DROP_SECONDS)));
    const form = mixForms(FOURS, SIT, sit);

    const gait =
      span(at, 0, 0.08) * (1 - span(at, SCURRY_END - 0.1, SCURRY_END));
    const beg = begging ? span(at, sitAt, sitAt + 0.2) * (1 - caught) : 0;
    const sniff = begging
      ? 0
      : span(at, SCURRY_END, SCURRY_END + 0.15) *
        (1 - span(at, DIG_END - 0.05, DIG_END + 0.1));
    const dig = begging
      ? 0
      : span(at, SNIFF_END, SNIFF_END + 0.12) *
        (1 - span(at, DIG_END - 0.08, DIG_END));
    const alert =
      easeOutBack(span(at, ALERT_START, ALERT_START + 0.1)) *
      (1 - easeInOutCubic(span(at, ALERT_END, ALERT_END + 0.2)));
    const mourn = bump(span(at, EAT_END, MOURN_END + DROP_SECONDS));
    const eating =
      clamp01(sit) *
      (begging ? caught : 1) *
      (1 - span(at, EAT_END, EAT_END + 0.15));

    form[ROOT_X] = lerp(
      this.fromX,
      target,
      easeInOutSine(span(at, 0, SCURRY_END)),
    );
    const settled = begging ? lerp(side * BEG_YAW, facing, caught) : facing;
    const yaw = lerp(
      lerp(this.fromYaw, heading, easeInOutCubic(span(at, 0, 0.16))),
      settled,
      easeInOutCubic(span(at, SCURRY_END - 0.12, SCURRY_END + 0.2)),
    );
    form[ROOT_YAW] = yaw;

    const stride = Math.sin(time * GAIT_SPEED) * 0.75 * gait;
    form[OFFSET.leftArm + ROTATION] += stride;
    form[OFFSET.rightLeg + ROTATION] += stride;
    form[OFFSET.rightArm + ROTATION] -= stride;
    form[OFFSET.leftLeg + ROTATION] -= stride;
    form[ROOT_Y] += Math.abs(Math.sin(time * GAIT_SPEED)) * 0.6 * gait;

    const head = OFFSET.head;
    form[head + 1] -= 1.6 * sniff;
    form[head + 2] += 0.6 * sniff;
    form[head + ROTATION] +=
      0.5 * sniff + Math.sin(time * 26) * 0.05 * sniff * (1 - dig);
    form[head + ROTATION + 1] +=
      -yaw * 0.55 * (1 - gait) * (1 - sniff * 0.7) * (1 - beg) +
      side * 0.95 * alert;

    const scoop = Math.sin(time * DIG_SPEED);
    form[OFFSET.leftArm + ROTATION] += (-0.35 + scoop * 0.6) * dig;
    form[OFFSET.rightArm + ROTATION] += (-0.35 - scoop * 0.6) * dig;
    form[head + ROTATION] += Math.abs(scoop) * 0.07 * dig;

    const plead = (-0.5 + Math.sin(time * 10) * 0.14) * beg;
    form[OFFSET.leftArm + ROTATION] += plead;
    form[OFFSET.rightArm + ROTATION] += plead;
    form[head + ROTATION] -= 0.5 * beg;

    let nibble = 0;
    for (const bite of BITES) {
      nibble += bump(span(at, bite - 0.14, bite + 0.2));
    }
    const rub = Math.sin(time * RUB_SPEED) * 0.14 * eating * (1 - alert);
    form[OFFSET.leftArm + ROTATION] += rub - 0.28 * nibble + 0.45 * mourn;
    form[OFFSET.rightArm + ROTATION] += -rub - 0.28 * nibble + 0.45 * mourn;
    form[head + ROTATION] += 0.1 * eating + 0.3 * nibble + 0.4 * mourn;

    form[TAIL_SWEEP] +=
      Math.sin(time * GAIT_SPEED * 0.5) * 0.12 * gait +
      Math.sin(time * 2.4) * 0.07 * (1 - gait) +
      Math.sin(time * 15) * 0.16 * beg;

    this.updateCookie(at);
    this.apply(player, form);

    if (dig > 0.6) this.dig();
  }

  private beginCycle(cycle: number): void {
    this.cycle = cycle;
    this.bites = 0;
    this.cookieSize = 0;
    this.fromX = this.shown[ROOT_X];
    this.fromYaw = this.shown[ROOT_YAW];
    this.asked = false;
    this.donor = cycle % 2 === 0 ? this.findDonor() : null;
    this.side = this.donor ? this.donor.side : this.side > 0 ? -1 : 1;
    this.foundAt = this.donor ? Number.POSITIVE_INFINITY : DIG_END + 0.02;
  }

  private findDonor(): Donor | null {
    const mine = this.viewer.canvas.getBoundingClientRect();
    const mineX = mine.left + mine.width / 2;
    const mineY = mine.top + mine.height / 2;
    let best: Donor | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const member of stage.others(this.username)) {
      if (member.isBusy()) continue;
      const rect = member.viewer.canvas.getBoundingClientRect();
      const offsetX = rect.left + rect.width / 2 - mineX;
      const offsetY = rect.top + rect.height / 2 - mineY;
      if (Math.abs(offsetY) > mine.height * ROW_TOLERANCE) continue;
      if (Math.abs(offsetX) >= bestDistance) continue;
      bestDistance = Math.abs(offsetX);
      best = { member, side: offsetX > 0 ? 1 : -1 };
    }
    return best;
  }

  private ask(donor: Donor): void {
    this.asked = true;
    const toward = donor.side > 0 ? -1 : 1;
    this.toss = donor.member.playGuest(
      (_viewer, done) =>
        new TossAnimation(toward, () => this.release(donor, toward), done),
    );
    if (this.toss) return;
    this.donor = null;
    this.foundAt = DIG_END + 0.02;
  }

  private release(donor: Donor, toward: -1 | 1): void {
    if (this.stoppedAt !== null || this.donor !== donor) return;
    const skin = donor.member.viewer.playerObject.skin;
    const hand = toViewport(
      donor.member.viewer,
      toward > 0 ? skin.leftArm : skin.rightArm,
      0,
      -10,
      0,
    );
    const flight: Flight = { start: this.progress, hand };
    this.flight = flight;
    fx.paint((ctx) => {
      if (this.flight !== flight) return false;
      const t = span(
        this.progress,
        flight.start,
        flight.start + FLIGHT_SECONDS,
      );
      const paws = toViewport(this.viewer, this.cookie, 0, 0, 0);
      const block = Math.max(Math.round(this.unit * 0.9), 1);
      const x = Math.round(lerp(hand.x, paws.x, t) - block * 1.5);
      const y = Math.round(
        lerp(hand.y, paws.y, t) -
          bump(t) * FLIGHT_ARC * this.unit -
          block * 1.5,
      );
      ctx.fillStyle = "#c98f52";
      ctx.fillRect(x, y, block * 3, block * 3);
      ctx.fillStyle = "#a8703a";
      ctx.fillRect(x, y + block * 2, block * 3, block);
      ctx.fillStyle = "#5a3418";
      ctx.fillRect(x + block, y, block, block);
      ctx.fillRect(x + block * 2, y + block, block, block);
      return true;
    });
  }

  private endToss(): void {
    this.toss?.cancel();
    this.toss = null;
    this.flight = null;
  }

  private updateCookie(at: number): void {
    while (this.bites < BITES.length && at >= BITES[this.bites]) {
      this.bites++;
      this.crumble();
    }
    const found = Number.isFinite(this.foundAt)
      ? easeOutBack(span(at, this.foundAt, this.foundAt + 0.18))
      : 0;
    const bitten = this.bites === 0 ? 0 : at - BITES[this.bites - 1];
    this.cookieSize =
      found *
      lerp(
        BITE_SIZES[Math.max(this.bites - 1, 0)],
        BITE_SIZES[this.bites],
        span(bitten, 0, 0.08),
      );
  }

  private comeBack(player: PlayerObject): void {
    const t = span(this.progress - (this.stoppedAt ?? 0), 0, RETURN_SECONDS);
    const eased = easeInOutCubic(t);
    this.cookieSize = this.stopCookie * (1 - span(t, 0, 0.3));
    this.apply(player, mixForms(this.stopForm ?? STAND, STAND, eased));
    this.setFur(this.stopFur * (1 - eased));
    if (t >= 1) this.finish();
  }

  private dig(): void {
    const now = performance.now();
    const ground = groundPoint(this.viewer);
    const skin = this.viewer.playerObject.skin;
    const paw = toViewport(
      this.viewer,
      Math.random() < 0.5 ? skin.leftArm : skin.rightArm,
      0,
      -10,
      0,
    );
    if (now - this.lastDust >= DUST_EVERY_MS) {
      this.lastDust = now;
      dustBurst({ x: paw.x, y: ground.y }, this.unit, 4, 0.5);
    }
    if (now - this.lastJunk < JUNK_EVERY_MS) return;
    this.lastJunk = now;
    const away = Math.random() < 0.5 ? -1 : 1;
    fx.emit({
      x: paw.x + rand(-2, 2) * this.unit,
      y: ground.y - 2 * this.unit,
      vx: away * rand(14, 34) * this.unit,
      vy: -rand(40, 62) * this.unit,
      gravity: 150 * this.unit,
      drag: 0.4,
      life: rand(0.9, 1.3),
      size: rand(1.6, 2.4) * this.unit,
      colors: JUNK[Math.floor(Math.random() * JUNK.length)],
      fadeFrom: 0.75,
      floor: ground.y,
    });
  }

  private crumble(): void {
    const at = toViewport(this.viewer, this.cookie, 0, 0, 0);
    const floor = groundPoint(this.viewer).y;
    for (let crumb = 0; crumb < 3; crumb++) {
      fx.emit({
        x: at.x + rand(-1, 1) * this.unit,
        y: at.y,
        vx: rand(-10, 10) * this.unit,
        vy: -rand(4, 14) * this.unit,
        gravity: 120 * this.unit,
        life: rand(0.5, 0.8),
        size: rand(0.8, 1.2) * this.unit,
        colors: CRUMBS,
        floor,
      });
    }
  }
}
