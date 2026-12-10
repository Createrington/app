// Headless tool: composites the GitHub social preview (1280x640, uploaded by
// hand in the repository settings) in the og card look: the wordmark and home
// hero tagline on the left, two site windows behind the Blender team render
// from assets/team-art/ on the right.
//
// Run: pnpm --filter @createrington/server util:render-social-preview [outPath]

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { createCanvas, loadImage, type SKRSContext2D } from "@napi-rs/canvas";
import { fitFontSize } from "@/utils/canvas";
import {
  BG_TOP,
  BG_BOT,
  AMBER,
  FOREGROUND,
  MUTED,
  registerBrandFonts,
  paintUrlChip,
  paintBrowserFrame,
  type BrowserFrame,
} from "@/utils/og-card";
import { ASSETS } from "./og-shared";

const W = 1280;
const H = 640;
const SUPERSAMPLE = 2;
const TEXT_X = 56;
const TEAM_HEIGHT = 400;

const here = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(here, "..", "..", "..", "..", "..");
const SHOTS = join(REPO_ROOT, "screenshots");
const TEAM_RENDER = join(here, "assets", "team-art", "heroes-deep.png");

const WINDOWS: readonly (BrowserFrame & { file: string })[] = [
  {
    file: "web-chat.webp",
    url: "createrington.com/chat",
    centerX: 880,
    centerY: 150,
    width: 470,
    angle: -7,
  },
  {
    file: "blue-map.webp",
    url: "createrington.com/blue-map",
    centerX: 1100,
    centerY: 250,
    width: 520,
    angle: -7,
  },
];

function paintBackground(ctx: SKRSContext2D): void {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, BG_TOP);
  bg.addColorStop(1, BG_BOT);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const sheen = ctx.createLinearGradient(0, 0, 0, 170);
  sheen.addColorStop(0, "rgba(255,255,255,0.035)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, 170);

  const pool = ctx.createRadialGradient(900, 420, 30, 900, 420, 560);
  pool.addColorStop(0, "rgba(255,185,0,0.20)");
  pool.addColorStop(0.45, "rgba(255,150,0,0.09)");
  pool.addColorStop(1, "rgba(255,150,0,0)");
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);
}

async function paintWindows(ctx: SKRSContext2D): Promise<void> {
  for (const frame of WINDOWS) {
    paintBrowserFrame(ctx, await loadImage(join(SHOTS, frame.file)), frame);
  }
}

async function paintTeam(ctx: SKRSContext2D): Promise<void> {
  const img = await loadImage(TEAM_RENDER);
  const w = (img.width * TEAM_HEIGHT) / img.height;
  const x = W - w;
  const y = H - TEAM_HEIGHT;
  ctx.save();
  ctx.shadowColor = "rgba(255,185,0,0.28)";
  ctx.shadowBlur = 16;
  ctx.drawImage(img, x, y, w, TEAM_HEIGHT);
  ctx.restore();
  ctx.drawImage(img, x, y, w, TEAM_HEIGHT);
}

async function paintText(ctx: SKRSContext2D): Promise<void> {
  const wordmark = await loadImage(join(ASSETS, "createrington-wordmark.png"));
  const wordmarkW = 330;
  ctx.drawImage(
    wordmark,
    TEXT_X,
    54,
    wordmarkW,
    (wordmarkW * wordmark.height) / wordmark.width,
  );

  ctx.textBaseline = "alphabetic";
  const tagFont = (s: number) => `700 ${s}px Outfit`;
  const tagSize = fitFontSize(
    ctx,
    "Automate Everything.",
    tagFont,
    [48, 46, 44, 42],
    420,
  );
  ctx.letterSpacing = "-1px";
  const line1Y = 236;
  const line2Y = line1Y + tagSize + 2;

  ctx.font = tagFont(tagSize);
  ctx.fillStyle = FOREGROUND;
  ctx.fillText("Build ", TEXT_X, line1Y);
  ctx.fillStyle = AMBER;
  ctx.fillText("Big.", TEXT_X + ctx.measureText("Build ").width, line1Y);
  ctx.fillStyle = FOREGROUND;
  ctx.fillText("Automate ", TEXT_X, line2Y);
  ctx.fillStyle = AMBER;
  ctx.fillText(
    "Everything.",
    TEXT_X + ctx.measureText("Automate ").width,
    line2Y,
  );
  ctx.letterSpacing = "0px";

  const subY = line2Y + 40;
  ctx.font = "400 21px Outfit";
  ctx.fillStyle = MUTED;
  ctx.fillText("A Create-powered Minecraft server.", TEXT_X, subY);

  paintUrlChip(ctx, "createrington.com", TEXT_X, subY + 24);
}

async function main(): Promise<void> {
  const outPath = process.argv[2] ?? join(SHOTS, "social-preview.png");

  registerBrandFonts();
  const canvas = createCanvas(W * SUPERSAMPLE, H * SUPERSAMPLE);
  const ctx = canvas.getContext("2d");
  ctx.scale(SUPERSAMPLE, SUPERSAMPLE);
  ctx.imageSmoothingQuality = "high";

  paintBackground(ctx);
  await paintWindows(ctx);
  await paintTeam(ctx);
  await paintText(ctx);

  const out = createCanvas(W, H);
  const outCtx = out.getContext("2d");
  outCtx.imageSmoothingQuality = "high";
  outCtx.drawImage(canvas, 0, 0, W, H);

  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, out.toBuffer("image/png"));
  console.log(`wrote ${outPath} (${W}x${H})`);
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
