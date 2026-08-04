import type { Direction } from "../game/types";
import { TILE } from "../game/world/maps";
import { C } from "./palette";

type Ctx = CanvasRenderingContext2D;

const px = (ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

/**
 * The player. 16×16, four facings, two-frame walk cycle.
 * `step` alternates 0/1 while moving and rests at 0 when still.
 */
export function drawPlayer(
  ctx: Ctx,
  tx: number,
  ty: number,
  facing: Direction,
  step: number
): void {
  ctx.save();
  ctx.translate(tx * TILE, ty * TILE);

  // Contact shadow, so the sprite sits on the ground instead of floating.
  ctx.globalAlpha = 0.28;
  px(ctx, "#000000", 4, 14, 8, 2);
  ctx.globalAlpha = 1;

  const back = facing === "up";
  const legL = step === 0 ? 0 : 1;
  const legR = step === 0 ? 1 : 0;

  px(ctx, C.playerPants, 5, 11 + legL, 2, 4 - legL);
  px(ctx, C.playerPants, 9, 11 + legR, 2, 4 - legR);
  px(ctx, C.outline, 5, 14, 2, 1);
  px(ctx, C.outline, 9, 14, 2, 1);

  px(ctx, C.outline, 3, 6, 10, 6);
  px(ctx, C.playerShirt, 4, 6, 8, 5);
  px(ctx, "#f0805a", 4, 6, 8, 1);

  // Arms swing opposite the legs.
  px(ctx, C.skin[0], 3, 8 + legR, 1, 3);
  px(ctx, C.skin[0], 12, 8 + legL, 1, 3);

  px(ctx, C.outline, 4, 1, 8, 6);
  px(ctx, C.skin[0], 5, 2, 6, 4);

  if (back) {
    px(ctx, C.hair[1], 5, 1, 6, 4);
  } else {
    px(ctx, C.hair[1], 5, 1, 6, 2);
    const eyeY = 4;
    if (facing === "down") {
      px(ctx, C.outline, 6, eyeY, 1, 1);
      px(ctx, C.outline, 9, eyeY, 1, 1);
    } else if (facing === "left") {
      px(ctx, C.outline, 5, eyeY, 1, 1);
      px(ctx, C.hair[1], 9, 1, 2, 3);
    } else {
      px(ctx, C.outline, 10, eyeY, 1, 1);
      px(ctx, C.hair[1], 5, 1, 2, 3);
    }
  }

  ctx.restore();
}
