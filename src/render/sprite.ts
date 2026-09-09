import type { Direction } from "../game/types";
import { TILE } from "../game/world/maps";
import { C } from "./palette";

type Ctx = CanvasRenderingContext2D;

const px = (ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

interface NpcLook {
  hair: string;
  hair2?: string;
  body: string;
  body2?: string;
  skin: string;
  /** Drawn over the face — sunglasses, a cap brim. */
  accent?: string;
}

const LOOKS: Record<string, NpcLook> = {
  kyle: { hair: "#6b4a1f", hair2: "#8a6329", body: "#3f8f6a", body2: "#c9543f", skin: "#d8a273" },
  henderson: { hair: "#1a1a24", body: "#232a4a", body2: "#161c33", skin: "#c98a5e", accent: "#e0c341" },
  zara: { hair: "#2a1a12", hair2: "#b8433f", body: "#c9c2b0", body2: "#7a5a3f", skin: "#8d5a34" },
  deb: { hair: "#b8b4ac", body: "#6b4a8f", body2: "#3f2f5c", skin: "#d8a273" },
  guy: { hair: "#14131a", body: "#20202a", body2: "#14141c", skin: "#a87a52", accent: "#0a0a0f" },
};

/** An NPC. Same silhouette as the player so the world reads consistently. */
export function drawNpc(
  ctx: Ctx,
  tx: number,
  ty: number,
  id: string,
  facing: Direction,
  frame: number
): void {
  const look = LOOKS[id] ?? LOOKS.kyle;
  const bob = Math.sin(frame * 0.06 + tx * 1.7 + ty) > 0.6 ? 1 : 0;

  ctx.save();
  ctx.translate(tx * TILE, ty * TILE);

  ctx.globalAlpha = 0.28;
  px(ctx, "#000000", 4, 14, 8, 2);
  ctx.globalAlpha = 1;

  px(ctx, "#1b1b26", 5, 11 + bob, 2, 4 - bob);
  px(ctx, "#1b1b26", 9, 11, 2, 4);

  px(ctx, C.outline, 3, 6, 10, 6);
  px(ctx, look.body, 4, 6, 8, 5);
  if (look.body2) px(ctx, look.body2, 4, 9, 8, 2);

  px(ctx, look.skin, 3, 8, 1, 3);
  px(ctx, look.skin, 12, 8, 1, 3);

  px(ctx, C.outline, 4, 1, 8, 6);
  px(ctx, look.skin, 5, 2, 6, 4);

  if (id === "kyle") {
    // Dreads past the shoulders, which is most of the silhouette.
    px(ctx, look.hair, 4, 0, 8, 3);
    px(ctx, look.hair2 ?? look.hair, 3, 2, 1, 7);
    px(ctx, look.hair, 12, 2, 1, 6);
    px(ctx, look.hair2 ?? look.hair, 4, 3, 1, 4);
  } else if (id === "henderson") {
    px(ctx, look.hair, 4, 0, 8, 3);
    px(ctx, look.hair, 3, 3, 10, 1);
    if (look.accent) px(ctx, look.accent, 7, 1, 2, 1);
  } else if (id === "zara") {
    px(ctx, look.hair2 ?? look.hair, 4, 0, 8, 3);
    px(ctx, look.hair2 ?? look.hair, 3, 2, 1, 4);
    px(ctx, look.hair, 5, 3, 6, 1);
  } else if (id === "deb") {
    px(ctx, look.hair, 4, 0, 8, 3);
    px(ctx, look.hair, 3, 2, 1, 5);
    px(ctx, look.hair, 12, 2, 1, 5);
  } else {
    px(ctx, look.hair, 4, 0, 8, 4);
    px(ctx, look.hair, 3, 3, 10, 2);
  }

  if (facing !== "up") {
    if (look.accent && id === "guy") {
      px(ctx, look.accent, 5, 4, 6, 2);
    } else {
      px(ctx, C.outline, 6, 4, 1, 1);
      px(ctx, C.outline, 9, 4, 1, 1);
    }
  }

  ctx.restore();
}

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
