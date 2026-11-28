import { describe, expect, it, vi } from "vitest";
import type { Input } from "@/lib/skin-runner/input";
import type { Particles } from "@/lib/skin-runner/particles";
import { Player, type Stride } from "@/lib/skin-runner/player";
import type { Obstacle } from "@/lib/skin-runner/spawner";
import type { PitKind, Sprite } from "@/lib/skin-runner/sprites";

const DT = 1 / 120;
const X = 36;

function fakeInput(patch: Partial<Input> = {}) {
  let queued = false;
  const input = {
    jumpHeld: false,
    downHeld: false,
    queueJump: () => void (queued = true),
    takeJump: () => {
      const was = queued;
      queued = false;
      return was;
    },
    ...patch,
  };
  return input as unknown as Input;
}

function fakeParticles() {
  return { dust: vi.fn(), sparkle: vi.fn() };
}

function stride(input: Input, particles = fakeParticles()): Stride {
  return {
    speed: 110,
    x: X,
    dust: [200, 180, 140],
    input,
    particles: particles as unknown as Particles,
  };
}

function jumpAndLand(
  player: Player,
  input: Input,
  particles = fakeParticles(),
) {
  input.queueJump();
  let peak = 0;
  let airtime = 0;
  player.run(DT, stride(input, particles));
  while (!player.grounded && airtime < 5) {
    player.run(DT, stride(input, particles));
    peak = Math.max(peak, player.y);
    airtime += DT;
  }
  return { peak, airtime };
}

function pit(kind: PitKind | undefined, x = 40): Obstacle {
  return {
    kind: kind === "lava" ? "lava" : kind === "void" ? "gap" : "cactus",
    sprite: {
      frames: [{ width: 16, height: 2 } as Sprite],
      w: 16,
      h: 2,
      hit: { x: 0, y: 0, w: 16, h: 2 },
      pit: kind,
    },
    x,
    bottom: 0,
    speedMul: 1,
    frame: 0,
    frameT: 0,
  };
}

describe("Player", () => {
  it("cannot jump until it has turned to run sideways", () => {
    const player = new Player("turning");
    const input = fakeInput();

    input.queueJump();
    player.run(DT, stride(input));
    expect(player.grounded).toBe(true);

    for (let t = 0; t < 0.25; t += DT) player.run(DT, stride(input));
    expect(player.facing).toBe("side");
    input.queueJump();
    player.run(DT, stride(input));
    expect(player.grounded).toBe(false);
  });

  it("jumps, lands back on the ground and kicks up landing dust", () => {
    const player = new Player("side");
    const particles = fakeParticles();

    const { peak } = jumpAndLand(player, fakeInput(), particles);

    expect(peak).toBeGreaterThan(20);
    expect(player.y).toBe(0);
    expect(player.vy).toBe(0);
    expect(player.squashT).toBeGreaterThan(0);
    expect(particles.dust).toHaveBeenCalledWith(X, [200, 180, 140], 6);
  });

  it("jumps higher while the jump is held", () => {
    const tap = jumpAndLand(new Player("side"), fakeInput());
    const held = jumpAndLand(new Player("side"), fakeInput({ jumpHeld: true }));

    expect(held.peak).toBeGreaterThan(tap.peak);
  });

  it("drops back faster while down is held", () => {
    const normal = jumpAndLand(new Player("side"), fakeInput());
    const fast = jumpAndLand(new Player("side"), fakeInput({ downHeld: true }));

    expect(fast.airtime).toBeLessThan(normal.airtime);
  });

  it("cannot jump again in mid air", () => {
    const player = new Player("side");
    const input = fakeInput();
    input.queueJump();
    player.run(DT, stride(input));
    for (let i = 0; i < 5; i++) player.run(DT, stride(input));
    const rising = player.vy;

    input.queueJump();
    player.run(DT, stride(input));

    expect(player.vy).toBeGreaterThan(rising);
  });

  it("ducks into a low, long hitbox only while sliding on the ground", () => {
    const player = new Player("side");

    expect(player.bounds(X, false)).toEqual({
      left: X - 3,
      right: X + 3,
      bottom: 0,
      top: 30,
    });
    expect(player.bounds(X, true)).toEqual({
      left: X - 10,
      right: X + 12,
      bottom: 0,
      top: 11,
    });

    const input = fakeInput();
    input.queueJump();
    player.run(DT, stride(input));
    player.run(DT, stride(input));
    const air = player.bounds(X, true);
    expect(air.top - air.bottom).toBeCloseTo(30);
    expect(air.right - air.left).toBe(6);
  });

  it("flashes red after running into an obstacle and stays above ground", () => {
    const player = new Player("side");
    const particles = fakeParticles();

    expect(
      player.die(pit(undefined), X, particles as unknown as Particles),
    ).toBe("hit");

    expect(player.sinking).toBe(false);
    expect(player.flash()).toBe("rgba(255, 70, 70, 0.55)");
    player.updateDead(0.1, X, particles as unknown as Particles);
    expect(player.flash()).toBeNull();
    player.updateDead(0.4, X, particles as unknown as Particles);
    expect(player.flash()).toBeNull();
    expect(player.y).toBe(0);
    expect(player.offset(X)).toBe(0);
  });

  it("sinks into lava, sliding to the middle of the pool, with a splash and flames", () => {
    const player = new Player("side");
    const particles = fakeParticles();
    const lava = pit("lava", 40);

    expect(player.die(lava, X, particles as unknown as Particles)).toBe("lava");
    expect(player.sinking).toBe(true);
    expect(player.flash()).toBe("rgba(255, 160, 40, 0.6)");
    expect(particles.sparkle).toHaveBeenCalledWith(48, 4, 14, [255, 150, 40]);

    for (let t = 0; t < 3; t += DT) {
      player.updateDead(DT, X, particles as unknown as Particles);
    }

    expect(player.y).toBe(-12);
    expect(player.offset(X)).toBe(48 - X);
    expect(particles.sparkle.mock.calls.length).toBeGreaterThan(10);
  });

  it("falls into the void without a flash, down to the bottom of the screen", () => {
    const player = new Player("side");
    const particles = fakeParticles() as unknown as Particles;

    expect(player.die(pit("void"), X, particles)).toBe("void");
    expect(player.flash()).toBeNull();

    for (let t = 0; t < 5; t += DT) player.updateDead(DT, X, particles);

    expect(player.y).toBe(-80);
  });

  it("glances around while idle and looks ahead again afterwards", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    const player = new Player("front");
    let time = 0;
    let maxTilt = 0;

    while (time < 2) {
      player.idle(time, DT);
      time += DT;
    }
    expect(player.pose.headTilt).toBe(0);
    while (time < 3.3) {
      player.idle(time, DT);
      maxTilt = Math.max(maxTilt, Math.abs(player.pose.headTilt));
      time += DT;
    }

    expect(maxTilt).toBeGreaterThan(0.1);
    expect(player.pose.headTilt).toBe(0);
    vi.restoreAllMocks();
  });
});
