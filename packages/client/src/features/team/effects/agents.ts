import type { PlayerObject, SkinViewer } from "skinview3d";
import { TeamEffect, type EffectContext } from "./core/effect";
import { fx, type FxFrame } from "./core/fx-layer";
import {
  bump,
  clamp01,
  easeInOutCubic,
  easeOutBack,
  lerp,
  rand,
  span,
} from "./core/math";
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
import { poof, SMOKE } from "./core/particles";
import { groundPoint, pixelsPerUnit, type Point } from "./core/screen";
import { stage } from "./core/stage";
import { collectPagePieces } from "./core/page-pieces";
import { prefersReducedMotion } from "@/lib/motion";

const TYPE_START = 0.1;
const TYPE_END = 0.75;
const SPLIT_AT = 0.85;
const BOSS_START = 1.15;
const RETURN_SECONDS = 0.45;
const CHAT_HOLD_MS = 1100;
const CHAT_FADE_MS = 300;

const AGENT_COUNT = 6;
const AGENT_COUNT_SMALL = 4;
const SITE_COUNT = 14;
const SPAWN_STAGGER_MS = 90;
const GLITCH_MS = 260;
const RUN_SPEED_PX = 650;
const HIT_EVERY_MS = 380;
const WORK_MIN_MS = 1200;
const WORK_MAX_MS = 4200;
const REST_MIN_MS = 200;
const REST_MAX_MS = 900;
const FIRST_LEAVE_MAX_MS = 700;
const AGENT_CHAT_COOLDOWN_MS = 2000;
const CHAT_LINES = 6;
const CHAT_LINE_MS = 9000;

const PROMPT = "/agents deploy --swarm --task automate";
const VERBS = [
  "refactoring",
  "optimizing",
  "patching",
  "rewriting",
  "polishing",
  "debugging",
  "automating",
];

const WHITE = "#ffffff";
const GRAY = "#aaaaaa";
const AQUA = "#55ffff";
const GREEN = "#55ff55";
const GOLD = "#ffaa00";
const RED = "#ff5555";

const GLITCH = ["#ffffff", "#55ffff", "#22b8c7"] as const;
const SPARKS = ["#ffffff", "#fff1b8", "#ffd65c", "#ff9d21"] as const;
const METAL = ["#ffffff", "#d8dcdc", "#9aa1a0"] as const;
const CODE = ["#55ff55", "#2bd12b", "#1b8f1b"] as const;

type Action = "hammer" | "wrench" | "type";
const ACTIONS: readonly Action[] = ["hammer", "wrench", "type"];

const TYPING = joints({
  headX: 0.38,
  bodyX: 0.12,
  leftArmX: -1.05,
  leftArmZ: -0.08,
  rightArmX: -1.05,
  rightArmZ: 0.08,
});

const SPLIT = symmetric({
  headX: -0.3,
  bodyX: -0.15,
  armX: -0.2,
  armZ: 1.25,
  legZ: 0.12,
  posY: 0.8,
});

const BOSS = joints({
  headX: -0.18,
  bodyX: -0.05,
  leftArmX: -1.05,
  leftArmY: -0.55,
  leftArmZ: -0.42,
  rightArmX: -1.05,
  rightArmY: 0.55,
  rightArmZ: 0.42,
});

type Part = "head" | "body" | "rightArm" | "leftArm" | "rightLeg" | "leftLeg";

type Sprite = Record<Part, HTMLCanvasElement>;

const PART_UV: Record<
  Part,
  {
    base: readonly [number, number];
    over: readonly [number, number];
    w: number;
    h: number;
  }
> = {
  head: { base: [8, 8], over: [40, 8], w: 8, h: 8 },
  body: { base: [20, 20], over: [20, 36], w: 8, h: 12 },
  rightArm: { base: [44, 20], over: [44, 36], w: 4, h: 12 },
  leftArm: { base: [36, 52], over: [52, 52], w: 4, h: 12 },
  rightLeg: { base: [4, 20], over: [4, 36], w: 4, h: 12 },
  leftLeg: { base: [20, 52], over: [4, 52], w: 4, h: 12 },
};

function buildSprite(viewer: SkinViewer): Sprite | null {
  const skin = viewer.skinCanvas;
  if (skin.width !== 64 || skin.height !== 64) return null;
  const out = {} as Sprite;
  for (const part of Object.keys(PART_UV) as Part[]) {
    const uv = PART_UV[part];
    const canvas = document.createElement("canvas");
    canvas.width = uv.w;
    canvas.height = uv.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(skin, uv.base[0], uv.base[1], uv.w, uv.h, 0, 0, uv.w, uv.h);
    ctx.drawImage(skin, uv.over[0], uv.over[1], uv.w, uv.h, 0, 0, uv.w, uv.h);
    out[part] = canvas;
  }
  return out;
}

type Segment = { text: string; color: string };
type ChatLine = { segments: Segment[]; at: number };

type Site = { element: Element; label: string; claimed: boolean };

type Agent = {
  id: number;
  bornAt: number;
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  runFrom: number;
  runMs: number;
  facing: 1 | -1;
  site: Site | null;
  action: Action;
  hits: number;
  hitEvery: number;
  workUntil: number;
  restUntil: number;
  lastHit: number;
  gone: boolean;
};

function describe(element: Element): string {
  const text = (element.textContent ?? "").replace(/\s+/g, " ").trim();
  if (text) return text.length > 22 ? `"${text.slice(0, 20)}…"` : `"${text}"`;
  if (element.tagName === "IMG") return "an image";
  if (element.tagName === "svg") return "an icon";
  return "the layout";
}

function pickSites(keep: HTMLElement, origin: Point, count: number): Site[] {
  const pieces = collectPagePieces(keep).filter(
    ({ rect }) => rect.width >= 36 && rect.height >= 10 && rect.top > 24,
  );
  const chosen: typeof pieces = [];
  const middleOf = (rect: DOMRect) => ({
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  });
  while (chosen.length < count && chosen.length < pieces.length) {
    let best: (typeof pieces)[number] | null = null;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const piece of pieces) {
      if (chosen.includes(piece)) continue;
      const at = middleOf(piece.rect);
      const score = chosen.length
        ? Math.min(
            ...chosen.map((other) => {
              const o = middleOf(other.rect);
              return Math.hypot(at.x - o.x, at.y - o.y);
            }),
          )
        : -Math.hypot(at.x - origin.x, at.y - origin.y);
      if (score > bestScore) {
        bestScore = score;
        best = piece;
      }
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen.map(({ element }) => ({
    element,
    label: describe(element),
    claimed: false,
  }));
}

let silenceActiveSwarm: (() => void) | null = null;

export class AgentSwarmEffect extends TeamEffect {
  private readonly unit: number;
  private readonly scale: number;
  private readonly sprite: Sprite | null;
  private readonly agents: Agent[] = [];
  private readonly chat: ChatLine[] = [];
  private readonly nudges: Animation[] = [];
  private sites: Site[] = [];
  private split = false;
  private promptSent = false;
  private stopPose: Pose | null = null;
  private stoppedNow: number | null = null;
  private scrollX = window.scrollX;
  private scrollY = window.scrollY;
  private painting = true;
  private lastAgentLine = 0;

  constructor(context: EffectContext) {
    super(context);
    this.unit = pixelsPerUnit(this.viewer);
    this.scale = Math.max(1, Math.min(2.5, this.unit * 0.48));
    this.sprite = buildSprite(this.viewer);
    void document.fonts?.load("16px Minecraft");
    stage.focus(this.username, () => this.swarmPoint());
    silenceActiveSwarm?.();
    silenceActiveSwarm = () => this.silence();
    fx.paint(this.paint);
  }

  protected animate(player: PlayerObject): void {
    if (this.stoppedAt === null) this.play(player);
    else this.comeBack(player);
  }

  protected onStop(): void {
    this.stopPose = capturePose(this.viewer.playerObject);
    this.recall();
  }

  dispose(): void {
    this.recall();
    resetPlayer(this.viewer.playerObject);
  }

  silence(): void {
    this.painting = false;
  }

  private recall(): void {
    stage.blur(this.username);
    const first = this.stoppedNow === null;
    this.stoppedNow ??= performance.now();
    for (const agent of this.agents) {
      if (agent.gone) continue;
      agent.gone = true;
      if (performance.now() < agent.bornAt) continue;
      const at = { x: agent.x, y: agent.y - 16 * this.scale };
      poof(at, this.scale * 2, 10, SMOKE);
      this.glitchBurst(at, 6);
    }
    if (first && this.split) {
      this.say([
        { text: "[AI] ", color: AQUA },
        { text: "✖ Weekly usage limit reached. ", color: RED },
        { text: "All agents terminated.", color: GRAY },
      ]);
    }
    for (const nudge of this.nudges) nudge.cancel();
    this.nudges.length = 0;
  }

  private swarmPoint(): Point | null {
    const working = this.agents.filter((agent) => !agent.gone && agent.site);
    if (!working.length) return null;
    const agent =
      working[Math.floor(performance.now() / 1500) % working.length];
    return { x: agent.x, y: agent.y - 16 * this.scale };
  }

  private play(player: PlayerObject): void {
    const time = this.progress;
    const typing =
      easeInOutCubic(span(time, 0, TYPE_START + 0.1)) *
      (1 - easeInOutCubic(span(time, TYPE_END, SPLIT_AT)));
    const splitPose =
      easeOutBack(span(time, TYPE_END, SPLIT_AT)) *
      (1 - easeInOutCubic(span(time, SPLIT_AT + 0.05, BOSS_START)));
    const boss = easeOutBack(span(time, BOSS_START - 0.1, BOSS_START + 0.3));

    let pose = mixJoints(REST_JOINTS, TYPING, typing);
    pose.leftArmX += Math.sin(time * 38) * 0.07 * typing;
    pose.rightArmX += Math.sin(time * 38 + 1.7) * 0.07 * typing;
    pose = mixJoints(pose, SPLIT, splitPose);
    pose = mixJoints(pose, BOSS, boss);
    pose.headX += bump((time * 1.6) % 1) * 0.1 * boss;
    applyJoints(player, pose);

    if (time >= TYPE_END && !this.promptSent) this.sendPrompt();
    if (time >= SPLIT_AT && !this.split) this.splitUp();
  }

  private comeBack(player: PlayerObject): void {
    const t = span(this.progress - (this.stoppedAt ?? 0), 0, RETURN_SECONDS);
    if (this.stopPose) mixToRest(player, this.stopPose, easeInOutCubic(t));
    if (t >= 1) this.finish();
  }

  private say(segments: Segment[]): void {
    this.chat.push({ segments, at: performance.now() });
    if (this.chat.length > CHAT_LINES) this.chat.shift();
  }

  private sendPrompt(): void {
    this.promptSent = true;
    this.say([
      { text: `<${this.username}> `, color: WHITE },
      { text: PROMPT, color: WHITE },
    ]);
  }

  private splitUp(): void {
    this.split = true;
    const ground = groundPoint(this.viewer);
    const count = window.innerWidth < 700 ? AGENT_COUNT_SMALL : AGENT_COUNT;
    this.sites = this.card ? pickSites(this.card, ground, SITE_COUNT) : [];
    this.say([
      { text: "[AI] ", color: AQUA },
      { text: `Spawning ${count} agents…`, color: GRAY },
    ]);
    this.glitchBurst({ x: ground.x, y: ground.y - 14 * this.unit }, 22);
    stage.shake(1.5, 180);

    const now = performance.now();
    for (let id = 0; id < count; id++) {
      this.agents.push({
        id: id + 1,
        bornAt: now + id * SPAWN_STAGGER_MS,
        x: ground.x + rand(-4, 4) * this.unit,
        y: ground.y,
        fromX: ground.x,
        fromY: ground.y,
        runFrom: 0,
        runMs: 0,
        facing: -1,
        site: null,
        action: ACTIONS[id % ACTIONS.length],
        hits: 0,
        hitEvery: HIT_EVERY_MS * rand(0.8, 1.3),
        workUntil: 0,
        restUntil:
          now + id * SPAWN_STAGGER_MS + GLITCH_MS + rand(0, FIRST_LEAVE_MAX_MS),
        lastHit: 0,
        gone: false,
      });
    }
  }

  private glitchBurst(at: Point, count: number): void {
    for (let index = 0; index < count; index++) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(10, 40) * this.unit;
      fx.emit({
        x: at.x + rand(-3, 3) * this.unit,
        y: at.y + rand(-6, 6) * this.unit,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.6,
        drag: 4,
        life: rand(0.25, 0.5),
        size: rand(1, 2) * this.unit,
        sizeEnd: 0.4 * this.unit,
        colors: GLITCH,
        additive: true,
      });
    }
  }

  private standPoint(site: Site): Point | null {
    const rect = site.element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;
    return {
      x: rect.left + Math.min(rect.width * 0.3, 40) + 6 * this.scale,
      y: rect.top + 1,
    };
  }

  private assign(agent: Agent, now: number): void {
    const free = this.sites.filter((site) => !site.claimed);
    const pool = free.length ? free : this.sites;
    if (!pool.length) return;
    const site = free.length
      ? free[Math.floor(Math.random() * free.length)]
      : pool[Math.floor(Math.random() * pool.length)];
    site.claimed = true;
    agent.site = site;
    const to = this.standPoint(site);
    if (!to) {
      site.claimed = false;
      agent.site = null;
      agent.restUntil = now + rand(REST_MIN_MS, REST_MAX_MS);
      return;
    }
    agent.fromX = agent.x;
    agent.fromY = agent.y;
    agent.runFrom = now;
    const distance = Math.hypot(to.x - agent.x, to.y - agent.y);
    agent.runMs =
      clamp01(distance / 2000) * 900 + (distance / RUN_SPEED_PX) * 450 + 250;
    agent.facing = to.x >= agent.x ? 1 : -1;
    agent.hits = 0;
    agent.workUntil = 0;
    agent.lastHit = 0;
  }

  private hit(agent: Agent, contact: Point): void {
    agent.hits++;
    const site = agent.site;
    if (!site) return;
    if (agent.action === "type") {
      for (let index = 0; index < 3; index++) {
        fx.emit({
          x: contact.x + rand(-4, 4) * this.scale,
          y: contact.y - rand(0, 4) * this.scale,
          vy: -rand(18, 34) * this.scale,
          life: rand(0.5, 0.8),
          size: 1.6 * this.scale,
          colors: CODE,
          fadeFrom: 0.4,
        });
      }
    } else {
      const colors = agent.action === "hammer" ? SPARKS : METAL;
      for (let index = 0; index < 5; index++) {
        const angle = rand(Math.PI * 1.1, Math.PI * 1.9);
        const speed = rand(30, 70) * this.scale;
        fx.emit({
          x: contact.x,
          y: contact.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 160 * this.scale,
          life: rand(0.25, 0.45),
          size: 1.4 * this.scale,
          sizeEnd: 0.6 * this.scale,
          colors,
          additive: agent.action === "hammer",
        });
      }
      this.nudge(site.element, agent);
    }

    if (performance.now() >= agent.workUntil) {
      const now = performance.now();
      if (now - this.lastAgentLine >= AGENT_CHAT_COOLDOWN_MS) {
        this.lastAgentLine = now;
        const verb = VERBS[Math.floor(Math.random() * VERBS.length)];
        this.say([
          { text: `[agent-${agent.id}] `, color: GOLD },
          { text: "✔ ", color: GREEN },
          { text: `${verb} ${site.label}`, color: GRAY },
        ]);
      }
      site.claimed = false;
      agent.site = null;
      agent.restUntil = performance.now() + rand(REST_MIN_MS, REST_MAX_MS);
      agent.action =
        ACTIONS[(ACTIONS.indexOf(agent.action) + 1) % ACTIONS.length];
    }
  }

  private nudge(element: Element, agent: Agent): void {
    if (prefersReducedMotion()) return;
    const side = (agent.action === "wrench" ? 1.5 : 0) * agent.facing;
    const nudge = element.animate(
      [
        { transform: "translate(0px, 0px)" },
        { transform: `translate(${side}px, 2px)` },
        { transform: "translate(0px, 0px)" },
      ],
      { duration: 140, easing: "ease-out", composite: "add" },
    );
    this.nudges.push(nudge);
    nudge.addEventListener("finish", () => {
      const index = this.nudges.indexOf(nudge);
      if (index >= 0) this.nudges.splice(index, 1);
    });
  }

  private followScroll(): void {
    const dx = window.scrollX - this.scrollX;
    const dy = window.scrollY - this.scrollY;
    this.scrollX = window.scrollX;
    this.scrollY = window.scrollY;
    if (dx === 0 && dy === 0) return;
    for (const agent of this.agents) {
      agent.x -= dx;
      agent.y -= dy;
      agent.fromX -= dx;
      agent.fromY -= dy;
    }
  }

  private paint = (ctx: CanvasRenderingContext2D, frame: FxFrame): boolean => {
    if (!this.painting) return false;
    const now = frame.now;
    this.followScroll();
    ctx.imageSmoothingEnabled = false;

    if (this.stoppedNow === null) {
      for (const agent of this.agents) this.step(ctx, agent, now);
    }

    const fade =
      this.stoppedNow === null
        ? 1
        : 1 - clamp01((now - this.stoppedNow - CHAT_HOLD_MS) / CHAT_FADE_MS);
    if (fade <= 0) {
      this.painting = false;
      return false;
    }
    this.drawChat(ctx, frame, now, fade);
    return true;
  };

  private step(ctx: CanvasRenderingContext2D, agent: Agent, now: number): void {
    if (agent.gone || now < agent.bornAt) return;
    const age = now - agent.bornAt;
    if (age >= GLITCH_MS && !agent.site && now >= agent.restUntil) {
      this.assign(agent, now);
    }

    let running = false;
    let swing = 0;
    const site = agent.site;
    const target = site ? this.standPoint(site) : null;
    if (site && target) {
      const t = clamp01((now - agent.runFrom) / agent.runMs);
      if (t < 1) {
        running = true;
        const eased = easeInOutCubic(t);
        const hop =
          Math.hypot(target.x - agent.fromX, target.y - agent.fromY) * 0.25;
        agent.x = lerp(agent.fromX, target.x, eased);
        agent.y =
          lerp(agent.fromY, target.y, eased) -
          Math.sin(t * Math.PI) * Math.min(hop, 140);
      } else {
        agent.x = target.x;
        agent.y = target.y;
        if (agent.workUntil === 0) {
          agent.workUntil = now + rand(WORK_MIN_MS, WORK_MAX_MS);
          agent.lastHit = now - rand(0, agent.hitEvery);
        }
        if (now - agent.lastHit >= agent.hitEvery) {
          agent.lastHit = now;
          const reach = agent.facing * 7 * this.scale;
          this.hit(agent, { x: agent.x + reach, y: agent.y });
        }
        swing = (now - agent.lastHit) / agent.hitEvery;
      }
    }

    if (age < GLITCH_MS && Math.floor(age / 50) % 2 === 1) return;
    this.drawAgent(ctx, agent, now, running, swing);
  }

  private drawAgent(
    ctx: CanvasRenderingContext2D,
    agent: Agent,
    now: number,
    running: boolean,
    swing: number,
  ): void {
    const sprite = this.sprite;
    if (!sprite) return;
    const s = this.scale;
    const stride = running ? Math.sin(now / 55 + agent.id) : 0;
    const bob = running ? Math.abs(stride) * 1.2 * s : 0;

    ctx.save();
    ctx.translate(Math.round(agent.x), Math.round(agent.y - bob));
    ctx.scale(agent.facing, 1);

    const limb = (part: Part, hipX: number, hipY: number, angle: number) => {
      ctx.save();
      ctx.translate(hipX * s, hipY * s);
      ctx.rotate(angle);
      ctx.drawImage(sprite[part], -2 * s, 0, 4 * s, 12 * s);
      ctx.restore();
    };

    limb("leftLeg", 2, -12, -stride * 0.6);
    limb("rightLeg", -2, -12, stride * 0.6);
    ctx.drawImage(sprite.body, -4 * s, -24 * s, 8 * s, 12 * s);
    limb("leftArm", 6, -24, stride * 0.7 * (running ? 1 : 0) - 0.1);

    let armAngle = -stride * 0.7;
    if (!running && agent.site) {
      const strike = bump(clamp01(swing * 1.4));
      if (agent.action === "hammer") armAngle = -2.4 + strike * 1.9;
      else if (agent.action === "wrench")
        armAngle = -1.4 + Math.sin(swing * Math.PI * 2) * 0.5;
      else armAngle = -0.9 + Math.sin(now / 45) * 0.15;
    }
    ctx.save();
    ctx.translate(-6 * s, -24 * s);
    ctx.rotate(-armAngle);
    ctx.drawImage(sprite.rightArm, -2 * s, 0, 4 * s, 12 * s);
    if (!running && agent.site && agent.action !== "type") {
      this.drawTool(ctx, agent.action, s);
    }
    ctx.restore();

    ctx.drawImage(sprite.head, -4 * s, -32 * s, 8 * s, 8 * s);
    ctx.restore();
  }

  private drawTool(
    ctx: CanvasRenderingContext2D,
    action: Action,
    s: number,
  ): void {
    const px = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x * s, y * s, w * s, h * s);
    };
    if (action === "hammer") {
      px(-0.5, 9, 1, 7, "#6b4520");
      px(-2.5, 15, 5, 3, "#8d9393");
      px(-2.5, 15, 5, 1, "#c4caca");
    } else {
      px(-0.5, 9, 1, 6, "#9aa1a0");
      px(-1.5, 14, 3, 1, "#c4caca");
      px(-1.5, 15, 1, 2, "#c4caca");
      px(0.5, 15, 1, 2, "#c4caca");
    }
  }

  private drawChat(
    ctx: CanvasRenderingContext2D,
    frame: FxFrame,
    now: number,
    fade: number,
  ): void {
    const size = frame.width < 700 ? 12 : 16;
    const lineHeight = size + 6;
    ctx.font = `${size}px Minecraft, ui-monospace, monospace`;
    ctx.textBaseline = "top";
    const left = 12;
    let y = frame.height - 24 - lineHeight;

    const typing = this.stoppedNow === null && !this.promptSent;
    if (typing) {
      const typed = PROMPT.slice(
        0,
        Math.floor(PROMPT.length * span(this.progress, TYPE_START, TYPE_END)),
      );
      const cursor = Math.floor(now / 250) % 2 === 0 ? "_" : "";
      const text = `${typed}${cursor}`;
      const width = Math.max(ctx.measureText(text).width, frame.width * 0.3);
      ctx.globalAlpha = 0.6 * fade;
      ctx.fillStyle = "#000000";
      ctx.fillRect(left - 4, y + 2, width + 8, lineHeight);
      ctx.globalAlpha = fade;
      this.drawSegments(ctx, [{ text, color: WHITE }], left, y + 5, size);
      y -= lineHeight + 6;
    }

    for (let index = this.chat.length - 1; index >= 0; index--) {
      const line = this.chat[index];
      const age = now - line.at;
      const life =
        age < CHAT_LINE_MS - 800
          ? 1
          : 1 - clamp01((age - CHAT_LINE_MS + 800) / 800);
      if (life <= 0) continue;
      const text = line.segments.map((segment) => segment.text).join("");
      const width = ctx.measureText(text).width;
      ctx.globalAlpha = 0.5 * life * fade;
      ctx.fillStyle = "#000000";
      ctx.fillRect(left - 4, y, width + 8, lineHeight);
      ctx.globalAlpha = life * fade;
      this.drawSegments(ctx, line.segments, left, y + 3, size);
      y -= lineHeight;
    }
    ctx.globalAlpha = 1;
  }

  private drawSegments(
    ctx: CanvasRenderingContext2D,
    segments: Segment[],
    left: number,
    top: number,
    size: number,
  ): void {
    const shadow = Math.max(1, Math.round(size / 8));
    let x = left;
    for (const segment of segments) {
      ctx.fillStyle = "#3f3f3f";
      ctx.fillText(segment.text, x + shadow, top + shadow);
      ctx.fillStyle = segment.color;
      ctx.fillText(segment.text, x, top);
      x += ctx.measureText(segment.text).width;
    }
  }
}
