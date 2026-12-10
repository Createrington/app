// Headless tool: composites the README banner (screenshots/readme/banner.png)
// in the og card look: the card background and amber pool, the wordmark and
// home hero tagline on the left, and the Blender team render on the right.
// The render is exported from minecraft-models/team-art (heroes layout, deep
// lighting) and committed under assets/team-art/.
//
// Run: pnpm --filter @createrington/server util:render-readme-banner [outPath]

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
} from "@/utils/og-card";
import { ASSETS } from "./og-shared";

const W = 1280;
const H = 400;
const SCALE = 2;
const TEXT_X = 56;

const here = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(here, "..", "..", "..", "..", "..");
const TEAM_RENDER = join(here, "assets", "team-art", "heroes-deep.png");

function paintBackground(ctx: SKRSContext2D): void {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, BG_TOP);
  bg.addColorStop(1, BG_BOT);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const sheen = ctx.createLinearGradient(0, 0, 0, 110);
  sheen.addColorStop(0, "rgba(255,255,255,0.035)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, 110);

  const pool = ctx.createRadialGradient(900, 230, 30, 900, 230, 520);
  pool.addColorStop(0, "rgba(255,185,0,0.20)");
  pool.addColorStop(0.45, "rgba(255,150,0,0.09)");
  pool.addColorStop(1, "rgba(255,150,0,0)");
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);
}

async function paintTeam(ctx: SKRSContext2D): Promise<void> {
  const img = await loadImage(TEAM_RENDER);
  const h = H;
  const w = (img.width * h) / img.height;
  ctx.save();
  ctx.shadowColor = "rgba(255,185,0,0.28)";
  ctx.shadowBlur = 16;
  ctx.drawImage(img, W - w, 0, w, h);
  ctx.restore();
  ctx.drawImage(img, W - w, 0, w, h);
}

async function paintText(ctx: SKRSContext2D): Promise<void> {
  const wordmark = await loadImage(join(ASSETS, "createrington-wordmark.png"));
  const wordmarkW = 300;
  ctx.drawImage(
    wordmark,
    TEXT_X,
    44,
    wordmarkW,
    (wordmarkW * wordmark.height) / wordmark.width,
  );

  ctx.textBaseline = "alphabetic";
  const tagFont = (s: number) => `700 ${s}px Outfit`;
  const tagSize = fitFontSize(
    ctx,
    "Automate Everything.",
    tagFont,
    [44, 42, 40, 38],
    400,
  );
  ctx.letterSpacing = "-1px";
  const line1Y = 196;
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

  const subY = line2Y + 36;
  ctx.font = "400 19px Outfit";
  ctx.fillStyle = MUTED;
  ctx.fillText("A Create-powered Minecraft server.", TEXT_X, subY);

  paintUrlChip(ctx, "createrington.com", TEXT_X, subY + 20);
}

function paintBorder(ctx: SKRSContext2D): void {
  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
}

async function main(): Promise<void> {
  const outPath =
    process.argv[2] ?? join(REPO_ROOT, "screenshots", "readme", "banner.png");

  registerBrandFonts();
  const canvas = createCanvas(W * SCALE, H * SCALE);
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  ctx.imageSmoothingQuality = "high";

  paintBackground(ctx);
  await paintTeam(ctx);
  await paintText(ctx);
  paintBorder(ctx);

  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, canvas.toBuffer("image/png"));
  console.log(`wrote ${outPath} (${W * SCALE}x${H * SCALE})`);
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
