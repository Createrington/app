import { afterEach, describe, expect, it, vi } from "vitest";
import { LEVELS, type ExitPortal, type Level } from "@/lib/skin-runner/levels";
import type { Particles } from "@/lib/skin-runner/particles";
import type { Bounds } from "@/lib/skin-runner/player";
import { PORTAL_W } from "@/lib/skin-runner/portal";
import { Drifters, Spawner, type Course } from "@/lib/skin-runner/spawner";
import type {
  ObstacleSprite,
  Sprite,
  Sprites,
} from "@/lib/skin-runner/sprites";
import type { View } from "@/lib/skin-runner/view";

const WORLD = 200;
const PLAYER_X = 36;
const EVERYWHERE: Bounds = {
  left: -1e6,
  right: 1e6,
  bottom: -1e6,
  top: 1e6,
};

function sprite(width: number, height: number): Sprite {
  return { width, height } as Sprite;
}

function obstacle(w: number, h: number, frames = 1): ObstacleSprite {
  return {
    frames: Array.from({ length: frames }, () => sprite(w, h)),
    w,
    h,
    hit: { x: 0, y: 0, w, h },
  };
}

function fakeSprites(): Sprites {
  const level = { decor: [sprite(6, 6)], drifter: [sprite(16, 8)] };
  return {
    cactus: [
      obstacle(6, 12),
      obstacle(6, 14),
      obstacle(8, 12),
      obstacle(12, 16),
    ],
    creeper: obstacle(8, 16, 2),
    minecart: obstacle(14, 10),
    phantom: obstacle(14, 6),
    oak: obstacle(10, 20),
    magma: obstacle(10, 6),
    lava: [obstacle(16, 2)],
    blaze: obstacle(8, 12),
    hoglin: obstacle(14, 12),
    stalactite: obstacle(8, 12),
    enderman: obstacle(6, 28),
    chorus: [
      obstacle(8, 16),
      obstacle(8, 18),
      obstacle(8, 20),
      obstacle(8, 24),
    ],
    bullet: obstacle(6, 6),
    endermite: obstacle(6, 4),
    island: obstacle(20, 8),
    gap: [obstacle(16, 2)],
    sun: sprite(8, 8),
    moon: sprite(8, 8),
    obsidian: sprite(12, 12),
    endFrame: sprite(12, 12),
    endFrameEye: sprite(12, 12),
    levels: { overworld: level, nether: level, end: level },
  };
}

function course(distance: number, patch: Partial<Course> = {}): Course {
  return {
    level: LEVELS[0],
    exit: null,
    progress: 0,
    distance,
    speed: 110,
    worldWidth: WORLD,
    playerX: PLAYER_X,
    ...patch,
  };
}

function drawn(spawner: Spawner, time = 0) {
  const drawImage = vi.fn();
  const view: View = {
    ctx: { drawImage } as unknown as CanvasRenderingContext2D,
    W: 800,
    H: 384,
    texel: 4,
    groundPx: 328,
    worldWidth: WORLD,
    scroll: 0,
    time,
    nightMix: 0,
  };
  spawner.drawObstacles(view, PLAYER_X);
  return drawImage.mock.calls.map(([image]) => image as Sprite);
}

function fakeParticles() {
  return { sparkle: vi.fn(), dust: vi.fn() } as unknown as Particles & {
    sparkle: ReturnType<typeof vi.fn>;
  };
}

describe("Spawner", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("holds the first obstacle back until the opening gap is run", () => {
    const spawner = new Spawner(fakeSprites(), 150);

    spawner.spawn(course(149));
    expect(spawner.collide(EVERYWHERE)).toBeNull();

    spawner.spawn(course(150));
    expect(spawner.collide(EVERYWHERE)?.x).toBe(WORLD + 8);
  });

  it("only spawns obstacles the level has unlocked at this progress", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const early = new Spawner(fakeSprites(), 0);
    const late = new Spawner(fakeSprites(), 0);

    early.spawn(course(0, { progress: 0 }));
    late.spawn(course(0, { progress: 300 }));

    expect(early.collide(EVERYWHERE)?.kind).toBe("creeper");
    expect(late.collide(EVERYWHERE)).toMatchObject({
      kind: "phantom",
      bottom: 25,
      speedMul: 1.25,
    });
  });

  it("leaves a gap the player can react to before the next obstacle", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const spawner = new Spawner(fakeSprites(), 0);
    spawner.spawn(course(0));
    const first = spawner.collide(EVERYWHERE);
    const minimumGap = (first?.sprite.w ?? 0) + LEVELS[0].gap[0] + 110 * 0.3;

    spawner.spawn(course(minimumGap - 1));
    expect(drawn(spawner)).toHaveLength(1);

    spawner.spawn(course(minimumGap));
    expect(drawn(spawner)).toHaveLength(2);
  });

  it("moves obstacles at their own speed and drops them once off screen", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const spawner = new Spawner(fakeSprites(), 0);
    spawner.spawn(course(0, { progress: 300 }));

    spawner.advance(10, 0.1);
    expect(spawner.collide(EVERYWHERE)?.x).toBe(WORLD + 8 - 12.5);

    spawner.advance(WORLD, 0.1);
    expect(spawner.collide(EVERYWHERE)).toBeNull();
  });

  it("hits only when the player box overlaps the obstacle", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const spawner = new Spawner(fakeSprites(), 0);
    spawner.spawn(course(0));
    const hit = spawner.collide(EVERYWHERE);
    const left = hit?.x ?? 0;
    const top = hit?.sprite.h ?? 0;

    expect(
      spawner.collide({
        left,
        right: left + 6,
        bottom: top + 1,
        top: top + 31,
      }),
    ).toBeNull();
    expect(
      spawner.collide({ left: left - 10, right: left - 1, bottom: 0, top: 30 }),
    ).toBeNull();
    expect(
      spawner.collide({
        left,
        right: left + 6,
        bottom: top - 1,
        top: top + 29,
      }),
    ).toBe(hit);
  });

  it("opens the exit portal instead of an obstacle and reports when the player crosses it", () => {
    const exit = LEVELS[0].portal as ExitPortal;
    const particles = fakeParticles();
    const spawner = new Spawner(fakeSprites(), 0);

    spawner.spawn(course(0, { exit }));

    expect(spawner.collide(EVERYWHERE)).toBeNull();
    expect(spawner.portal).toMatchObject({ kind: "nether", x: WORLD + 8 });

    expect(spawner.advancePortal(10, 0.1, PLAYER_X, particles)).toBeNull();
    expect(particles.sparkle).toHaveBeenCalled();
    const toMiddle = WORLD + 8 - 10 + PORTAL_W / 2 - PLAYER_X;
    const entered = spawner.advancePortal(toMiddle, 0.01, PLAYER_X, particles);
    expect(entered?.entered).toBe(true);
    expect(spawner.advancePortal(1, 0.01, PLAYER_X, particles)).toBeNull();

    spawner.advancePortal(WORLD, 0.01, PLAYER_X, particles);
    expect(spawner.portal).toBeNull();
  });

  it("stops spawning between levels and starts again after a clear run-in", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const spawner = new Spawner(fakeSprites(), 0);
    spawner.spawn(course(0));

    spawner.leaveLevel(100);
    expect(spawner.collide(EVERYWHERE)).toBeNull();
    spawner.spawn(course(10_000));
    expect(spawner.collide(EVERYWHERE)).toBeNull();

    spawner.enterLevel(1000, 200);
    const nether: Level = LEVELS[1];
    const resumeAt = 1000 + 140 + 200 * 0.3;
    spawner.spawn(course(resumeAt - 1, { level: nether }));
    expect(spawner.collide(EVERYWHERE)).toBeNull();
    spawner.spawn(course(resumeAt, { level: nether }));
    expect(spawner.collide(EVERYWHERE)?.kind).toBe("lava");
  });

  it("keeps the old level's scenery scrolling away after leaving it", () => {
    const spawner = new Spawner(fakeSprites(), Infinity);
    const decorDrawn = (set: "current" | "leaving") => {
      const drawImage = vi.fn();
      spawner.drawDecor(
        {
          ctx: { drawImage } as unknown as CanvasRenderingContext2D,
          W: 800,
          H: 384,
          texel: 4,
          groundPx: 328,
          worldWidth: WORLD,
          scroll: 0,
          time: 0,
          nightMix: 0,
        },
        set,
      );
      return drawImage.mock.calls.length;
    };

    spawner.spawn(course(19));
    expect(decorDrawn("current")).toBe(0);
    spawner.spawn(course(20));
    expect(decorDrawn("current")).toBe(1);

    spawner.leaveLevel(20);
    expect(decorDrawn("current")).toBe(0);
    expect(decorDrawn("leaving")).toBe(1);

    spawner.advance(WORLD + 20, 0.1);
    expect(decorDrawn("leaving")).toBe(0);
  });

  it("makes a creeper blink as the player gets close", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    const sprites = fakeSprites();
    const spawner = new Spawner(sprites, 0);
    spawner.spawn(course(0));
    const [still, lit] = sprites.creeper.frames;

    expect(drawn(spawner, 0.1)[0]).toBe(still);

    spawner.advance(WORLD + 8 - PLAYER_X - 20, 0);
    expect(drawn(spawner, 0)[0]).toBe(still);
    expect(drawn(spawner, 0.1)[0]).toBe(lit);
  });
});

describe("Drifters", () => {
  const config = LEVELS[0].drifters;
  const field = (time: number, patch = {}) => ({
    config,
    frames: [sprite(16, 8)],
    time,
    worldWidth: WORLD,
    drift: config.drift,
    scroll: 0,
    ...patch,
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("scatters the first wave across the sky, one per update, up to the count", () => {
    const drifters = new Drifters();

    for (let i = 0; i < config.count + 3; i++) drifters.update(0, field(i));

    expect(drifters.list).toHaveLength(config.count);
    expect(drifters.list.every((d) => d.x >= 0 && d.x <= WORLD)).toBe(true);
  });

  it("brings later drifters in from the right edge", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const drifters = new Drifters();
    for (let i = 0; i < config.count; i++) drifters.update(0, field(i));
    drifters.list.shift();

    drifters.update(0, field(10));

    expect(drifters.list[drifters.list.length - 1].x).toBe(WORLD + 4);
  });

  it("waits the level's interval before the next one", () => {
    const nether = LEVELS[1].drifters;
    const drifters = new Drifters();

    drifters.update(0, field(0, { config: nether }));
    drifters.update(0, field(nether.interval - 0.1, { config: nether }));
    expect(drifters.list).toHaveLength(1);

    drifters.update(0, field(nether.interval, { config: nether }));
    expect(drifters.list).toHaveLength(2);
  });

  it("drifts faster with the run speed by depth and drops those past the left edge", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const drifters = new Drifters();
    drifters.update(0, field(0));
    const [drifter] = drifters.list;
    const startX = drifter.x;

    drifters.update(1, field(100, { scroll: 100 }));
    expect(drifter.x).toBeCloseTo(
      startX - (config.drift + 100 * drifter.depth),
    );

    drifter.x = -40;
    drifters.update(0, field(100));
    expect(drifters.list).not.toContain(drifter);
  });

  it("clears the sky on leaving a level and pauses new drifters briefly", () => {
    const drifters = new Drifters();
    drifters.update(0, field(0));

    drifters.leaveLevel(5);
    expect(drifters.list).toHaveLength(0);

    drifters.update(0, field(5.4));
    expect(drifters.list).toHaveLength(0);
    drifters.update(0, field(5.5));
    expect(drifters.list).toHaveLength(1);
    expect(drifters.list[0].x).toBeGreaterThan(WORLD);
  });
});
