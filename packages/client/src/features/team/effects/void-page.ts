import { collectPagePieces } from "./core/page-pieces";
import type { Point } from "./core/screen";

const FLIGHT_MS = 620;
const SPREAD_MS = 1300;
const RESTORE_RATE = 4;

export class PagePull {
  private readonly animations: Animation[] = [];
  private restoring = false;

  constructor(center: Point, keep: HTMLElement) {
    const pieces = collectPagePieces(keep);
    const far = Math.max(
      1,
      ...pieces.map(({ rect }) =>
        Math.hypot(
          rect.left + rect.width / 2 - center.x,
          rect.top + rect.height / 2 - center.y,
        ),
      ),
    );

    for (const { element, rect } of pieces) {
      const x = center.x - (rect.left + rect.width / 2);
      const y = center.y - (rect.top + rect.height / 2);
      const distance = Math.hypot(x, y);
      const spin = (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 360);
      const animation = element.animate(
        [
          { transform: "translate(0px, 0px) rotate(0deg) scale(1)" },
          {
            transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${spin.toFixed(0)}deg) scale(0.02)`,
          },
        ],
        {
          duration: FLIGHT_MS,
          delay: (distance / far) * SPREAD_MS + Math.random() * 120,
          easing: "cubic-bezier(0.55, 0, 0.9, 0.45)",
          fill: "forwards",
          composite: "add",
        },
      );
      this.animations.push(animation);
    }
  }

  restore(): void {
    if (this.restoring) return;
    this.restoring = true;
    for (const animation of this.animations) {
      const delay = Number(animation.effect?.getTiming().delay ?? 0);
      const elapsed = Number(animation.currentTime ?? 0) - delay;
      if (elapsed <= 0) {
        animation.cancel();
        continue;
      }
      animation.effect?.updateTiming({ delay: 0 });
      animation.currentTime = Math.min(elapsed, FLIGHT_MS);
      animation.playbackRate = -RESTORE_RATE;
      animation.addEventListener("finish", () => animation.cancel(), {
        once: true,
      });
    }
  }

  cancel(): void {
    for (const animation of this.animations) animation.cancel();
    this.animations.length = 0;
  }
}
