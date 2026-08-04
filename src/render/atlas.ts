import { TILE } from "../game/world/maps";
import { C, cellHash, pick } from "./palette";

type Ctx = CanvasRenderingContext2D;

/**
 * Every draw function works in a 16×16 box with the origin translated to it.
 * `ty` is passed so multi-row structures (the stage) can vary by row.
 */
type TileDraw = (ctx: Ctx, h: number, frame: number, ty: number) => void;

const px = (ctx: Ctx, color: string, x: number, y: number, w = 1, hgt = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, hgt);
};

function ground(ctx: Ctx, colors: string[], speck: string, h: number, density: number) {
  px(ctx, pick(colors, h), 0, 0, TILE, TILE);
  const n = Math.floor(h * 1000) % 97;
  for (let i = 0; i < density; i++) {
    const sx = (n * (i + 3) * 7) % TILE;
    const sy = (n * (i + 5) * 11) % TILE;
    px(ctx, speck, sx, sy, 1, 1);
  }
}

const grass: TileDraw = (ctx, h) => {
  ground(ctx, C.grass, C.grassTuft, h, 3);
  if (h > 0.72) {
    const gx = Math.floor(h * 13) % 12;
    px(ctx, C.grassTuft, gx + 2, 9, 1, 3);
    px(ctx, C.grassTuft, gx + 3, 10, 1, 2);
  }
};

const dirt: TileDraw = (ctx, h) => ground(ctx, C.dirt, C.dirtSpeck, h, 5);

const path: TileDraw = (ctx, h) => {
  ground(ctx, C.path, "#6b6252", h, 4);
  px(ctx, "#6b6252", 0, 0, TILE, 1);
};

const fence: TileDraw = (ctx) => {
  px(ctx, C.fence, 0, 0, TILE, TILE);
  px(ctx, C.fencePost, 0, 0, TILE, 2);
  px(ctx, C.fencePost, 3, 0, 2, TILE);
  px(ctx, C.fencePost, 11, 0, 2, TILE);
  px(ctx, "#4a4133", 0, 7, TILE, 2);
};

const tree: TileDraw = (ctx, h) => {
  ground(ctx, C.grass, C.grassTuft, h, 2);
  px(ctx, C.trunk, 7, 10, 2, 6);
  px(ctx, C.tree, 3, 2, 10, 9);
  px(ctx, C.tree, 2, 4, 12, 5);
  px(ctx, C.treeDark, 3, 8, 10, 3);
  px(ctx, "#26542b", 5, 3, 4, 3);
};

const van: TileDraw = (ctx, h) => {
  ground(ctx, C.dirt, C.dirtSpeck, h, 2);
  const body = pick(C.vanBody, h);
  px(ctx, C.outline, 1, 3, 14, 11);
  px(ctx, body, 2, 4, 12, 9);
  px(ctx, C.vanGlass, 3, 5, 10, 3);
  px(ctx, "#1a1a1a", 3, 13, 3, 2);
  px(ctx, "#1a1a1a", 10, 13, 3, 2);
  // Sun-faded bumper sticker. Every van has one.
  px(ctx, h > 0.5 ? "#d8c84a" : "#4ad8b0", 4, 10, 4, 2);
};

/** Stage lights cycle so the stage reads as the brightest thing on screen. */
const LAMPS = ["#ff6a3d", "#ffd166", "#8f5cff", "#3ddfd0", "#ff5fa2"];

const stage: TileDraw = (ctx, h, frame, ty) => {
  px(ctx, C.stage, 0, 0, TILE, TILE);

  if (ty <= 1) {
    // Lighting truss: steel beam with PAR cans throwing colour downward.
    px(ctx, C.truss, 0, 0, TILE, 3);
    px(ctx, "#57536a", 0, 1, TILE, 1);
    px(ctx, "#2b2836", 0, 3, TILE, 1);
    const lamp = LAMPS[(Math.floor(frame / 22) + Math.floor(h * 5)) % LAMPS.length];
    px(ctx, "#15131c", 4, 3, 3, 3);
    px(ctx, lamp, 5, 4, 2, 2);
    px(ctx, "#15131c", 10, 3, 3, 3);
    px(ctx, LAMPS[(Math.floor(frame / 22) + 2 + Math.floor(h * 5)) % LAMPS.length], 11, 4, 2, 2);
    // Beam spill under each lamp.
    ctx.save();
    ctx.globalAlpha = 0.16 + 0.07 * Math.sin(frame * 0.08 + h * 6);
    px(ctx, lamp, 4, 6, 4, 10);
    px(ctx, lamp, 10, 6, 4, 10);
    ctx.restore();
    return;
  }

  // Stage deck: amp stacks, monitors, the occasional band silhouette.
  px(ctx, "#242030", 0, 0, TILE, 11);
  px(ctx, "#0f0d15", 0, 11, TILE, 5);
  px(ctx, "#3a3548", 0, 10, TILE, 1);
  if (h > 0.72) {
    px(ctx, "#15131c", 3, 3, 10, 8);
    px(ctx, "#2e2a3c", 4, 4, 8, 3);
  } else if (h > 0.4) {
    // Someone up there is playing.
    px(ctx, "#0c0a11", 6, 2, 4, 9);
    px(ctx, "#0c0a11", 5, 5, 6, 3);
  }
  px(ctx, "#1a1722", 1, 12, 5, 3);
  px(ctx, "#1a1722", 10, 12, 5, 3);
};

const speaker: TileDraw = (ctx) => {
  px(ctx, C.speaker, 0, 0, TILE, TILE);
  px(ctx, C.speakerCone, 3, 2, 10, 5);
  px(ctx, C.speakerCone, 3, 9, 10, 5);
  px(ctx, "#0a090c", 6, 4, 4, 1);
  px(ctx, "#0a090c", 6, 11, 4, 1);
};

const rail: TileDraw = (ctx, h) => {
  ground(ctx, C.dirt, C.dirtSpeck, h, 3);
  px(ctx, C.railPost, 1, 4, 2, 10);
  px(ctx, C.railPost, 13, 4, 2, 10);
  px(ctx, C.rail, 0, 5, TILE, 2);
  px(ctx, C.rail, 0, 10, TILE, 1);
};

function crowdFigure(ctx: Ctx, x: number, y: number, h: number, frame: number, i: number) {
  const seed = (h * 9301 + i * 233) % 1;
  const bob = Math.sin(frame * 0.09 + seed * 13 + i * 2.1) > 0 ? 0 : 1;
  const skin = pick(C.skin, (seed * 3.7) % 1);
  const shirt = pick(C.shirt, (seed * 7.1) % 1);
  const hair = pick(C.hair, (seed * 11.3) % 1);
  px(ctx, shirt, x, y + 4 + bob, 4, 5);
  px(ctx, skin, x + 1, y + 1 + bob, 3, 3);
  px(ctx, hair, x + 1, y + bob, 3, 2);
  // A few arms up, so the crowd isn't a field of identical posture.
  if (seed > 0.82) px(ctx, skin, x + (seed > 0.91 ? 4 : -1), y + 1 + bob, 1, 3);
}

/**
 * Figures are jittered by the cell hash rather than placed at fixed offsets —
 * otherwise a wall of crowd tiles reads as repeating wallpaper.
 */
function crowdCell(ctx: Ctx, h: number, frame: number, count: number) {
  for (let i = 0; i < count; i++) {
    const jx = ((h * 977 * (i + 1)) % 1) * 11;
    const jy = ((h * 613 * (i + 2)) % 1) * 9;
    crowdFigure(ctx, Math.floor(jx), Math.floor(jy), h, frame, i);
  }
}

const crowdLight: TileDraw = (ctx, h, frame) => {
  ground(ctx, C.dirt, C.dirtSpeck, h, 3);
  crowdCell(ctx, h, frame, h > 0.45 ? 2 : 1);
};

const crowdDense: TileDraw = (ctx, h, frame) => {
  ground(ctx, C.dirt, C.dirtSpeck, h, 2);
  crowdCell(ctx, h, frame, h > 0.3 ? 4 : 3);
};

const water: TileDraw = (ctx, h) => {
  ground(ctx, C.path, "#6b6252", h, 2);
  px(ctx, C.outline, 2, 2, 12, 13);
  px(ctx, C.waterTank, 3, 3, 10, 8);
  px(ctx, "#7fb4d4", 4, 4, 3, 3);
  px(ctx, C.waterMetal, 3, 11, 10, 3);
  px(ctx, "#c9d4db", 5, 12, 2, 2);
  px(ctx, "#c9d4db", 9, 12, 2, 2);
};

const vendor: TileDraw = (ctx, h) => {
  ground(ctx, C.dirt, C.dirtSpeck, h, 2);
  px(ctx, C.outline, 0, 2, 16, 12);
  px(ctx, C.truck, 1, 3, 14, 10);
  px(ctx, C.awning, 0, 3, 16, 3);
  px(ctx, C.truckTrim, 1, 6, 14, 1);
  px(ctx, "#3b3630", 3, 8, 10, 4);
  px(ctx, "#e8d9a8", 4, 9, 8, 2);
  px(ctx, "#1a1a1a", 2, 13, 3, 2);
  px(ctx, "#1a1a1a", 11, 13, 3, 2);
};

const porta: TileDraw = (ctx, h) => {
  ground(ctx, C.dirt, C.dirtSpeck, h, 2);
  px(ctx, C.outline, 2, 1, 12, 14);
  px(ctx, C.portaBlue, 3, 2, 10, 12);
  px(ctx, C.portaDoor, 4, 4, 8, 10);
  px(ctx, "#8fb4d8", 5, 5, 6, 2);
  px(ctx, "#c9d4db", 10, 9, 1, 2);
  px(ctx, "#1d3f6b", 3, 2, 10, 2);
};

const merch: TileDraw = (ctx, h) => {
  ground(ctx, C.dirt, C.dirtSpeck, h, 2);
  px(ctx, C.tentDark, 0, 1, 16, 4);
  px(ctx, C.tent, 0, 1, 16, 2);
  px(ctx, "#5a4a3a", 1, 5, 1, 10);
  px(ctx, "#5a4a3a", 14, 5, 1, 10);
  px(ctx, C.shirtRack, 3, 6, 4, 5);
  px(ctx, pick(C.shirt, h), 3, 6, 4, 2);
  px(ctx, C.shirtRack, 9, 6, 4, 5);
  px(ctx, pick(C.shirt, (h + 0.4) % 1), 9, 6, 4, 2);
};

const camp: TileDraw = (ctx, h) => {
  ground(ctx, C.grass, C.grassTuft, h, 3);
  px(ctx, C.tentDark, 2, 5, 12, 9);
  px(ctx, C.tent, 3, 5, 10, 9);
  px(ctx, C.tentDark, 7, 7, 3, 7);
  px(ctx, "#e0d0b0", 7, 3, 2, 3);
  px(ctx, C.cooler, 12, 11, 4, 4);
  px(ctx, "#8f9aa3", 12, 11, 4, 1);
};

export const ATLAS: Record<string, TileDraw> = {
  grass,
  dirt,
  path,
  fence,
  tree,
  van,
  stage,
  speaker,
  rail,
  crowdLight,
  crowdDense,
  water,
  vendor,
  porta,
  merch,
  camp,
};

export function drawTile(
  ctx: Ctx,
  tileId: string,
  tx: number,
  ty: number,
  frame: number
): void {
  const draw = ATLAS[tileId];
  if (!draw) return;
  ctx.save();
  ctx.translate(tx * TILE, ty * TILE);
  draw(ctx, cellHash(tx, ty), frame, ty);
  ctx.restore();
}
