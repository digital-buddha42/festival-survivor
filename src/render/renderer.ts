import type { RunState } from "../game/types";
import { MAP_H, MAP_W, TILE } from "../game/world/maps";
import { facingTarget, mapFor } from "../game/world/logic";
import { facingNpc } from "../game/world/npcLogic";
import { TILES } from "../game/world/tiles";
import { drawTile } from "./atlas";
import { PHASE_LIGHT } from "./palette";
import { drawNpc, drawPlayer } from "./sprite";

export const VIEW_W = MAP_W * TILE;
export const VIEW_H = MAP_H * TILE;

type Ctx = CanvasRenderingContext2D;

/**
 * Light thrown from the stage, which lives along the top of the show map.
 * Rendered as an additive gradient so the front rows read as washed out and
 * the concourse at the back stays dark.
 */
function stageGlow(ctx: Ctx, run: RunState): void {
  const light = PHASE_LIGHT[run.phase];
  if (light.glow <= 0) return;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.75);
  g.addColorStop(0, light.glowColor);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.16 * light.glow;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
}

/** Marks the object the player is facing so "press E" has an obvious subject. */
function highlightTarget(ctx: Ctx, run: RunState, frame: number): void {
  const met = facingNpc(run);
  if (met) {
    const pulse = 0.5 + 0.3 * Math.sin(frame * 0.12);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = "#8fe0ff";
    ctx.lineWidth = 1;
    ctx.strokeRect(met.npc.x * TILE + 0.5, met.npc.y * TILE + 0.5, TILE - 1, TILE - 1);
    ctx.restore();
    return;
  }
  const target = facingTarget(run);
  if (!target) return;
  const ready = target.cooling <= 0;
  const pulse = 0.45 + 0.25 * Math.sin(frame * 0.12);
  ctx.save();
  ctx.globalAlpha = ready ? pulse : 0.2;
  ctx.strokeStyle = ready ? "#ffe08a" : "#7a7a86";
  ctx.lineWidth = 1;
  ctx.strokeRect(target.x * TILE + 0.5, target.y * TILE + 0.5, TILE - 1, TILE - 1);
  ctx.restore();
}

export function drawWorld(ctx: Ctx, run: RunState, frame: number, step: number): void {
  const map = mapFor(run);

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#11131a";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const tile = TILES[map.rows[y][x]];
      if (tile) drawTile(ctx, tile.id, x, y, frame);
    }
  }

  // Sort by row so someone standing lower overlaps someone standing higher.
  const actors = [
    ...run.npcs.map((n) => ({ y: n.y, draw: () => drawNpc(ctx, n.x, n.y, n.id, n.facing, frame) })),
    { y: run.pos.y, draw: () => drawPlayer(ctx, run.pos.x, run.pos.y, run.facing, step) },
  ].sort((a, b) => a.y - b.y);
  for (const actor of actors) actor.draw();

  stageGlow(ctx, run);

  // The night tint is eased off over the top of the map so the stage stays the
  // brightest thing on screen instead of being flattened into the dark.
  const light = PHASE_LIGHT[run.phase];
  if (light.glow > 0) {
    const fade = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.34);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, light.tint);
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H * 0.34);
    ctx.fillStyle = light.tint;
    ctx.fillRect(0, VIEW_H * 0.34, VIEW_W, VIEW_H * 0.66);
  } else {
    ctx.fillStyle = light.tint;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  highlightTarget(ctx, run, frame);
}
