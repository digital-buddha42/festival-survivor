import {
  BLADDER,
  INTERACTIONS,
  STEP_ENERGY,
  ZONE_EFFECT,
  BAND_PHASES,
  type InteractionDef,
} from "../balance";
import { applyEffect, clamp, pushLog } from "../core";
import { randomInt } from "../rng";
import type { Direction, Phase, RunState, StatKey } from "../types";
import { MAP_FOR_PHASE } from "./maps";
import { isWalkable, tileAt, type InteractionId, type Zone } from "./tiles";

const DELTA: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function mapFor(run: RunState) {
  return MAP_FOR_PHASE[run.phase];
}

export function spawnFor(phase: Phase) {
  return { ...MAP_FOR_PHASE[phase].spawn };
}

/** The zone the player is currently standing in. */
export function zoneAt(run: RunState): Zone {
  return tileAt(mapFor(run).rows, run.pos.x, run.pos.y)?.zone ?? "neutral";
}

/**
 * Per-second stat deltas from the current zone. Vibe only counts while the
 * band is playing — standing in a field in the lot is neither good nor bad.
 */
export function zoneDrain(run: RunState): Partial<Record<StatKey, number>> {
  const raw = ZONE_EFFECT[zoneAt(run)];
  if (BAND_PHASES.includes(run.phase)) return raw;
  const { vibe, ...rest } = raw;
  return rest;
}

export function cooldownKey(id: InteractionId, x: number, y: number): string {
  return `${id}@${x},${y}`;
}

export interface FacingTarget {
  id: InteractionId;
  def: InteractionDef;
  label: string;
  x: number;
  y: number;
  /** Seconds left on this object's cooldown, 0 when ready. */
  cooling: number;
  affordable: boolean;
}

/** The interactable the player is facing, if any. */
export function facingTarget(run: RunState): FacingTarget | null {
  const d = DELTA[run.facing];
  const x = run.pos.x + d.x;
  const y = run.pos.y + d.y;
  const tile = tileAt(mapFor(run).rows, x, y);
  if (!tile?.interact) return null;
  const def = INTERACTIONS[tile.interact];
  const cost = def.effect.cash ?? 0;
  return {
    id: tile.interact,
    def,
    label: tile.label ?? tile.id,
    x,
    y,
    cooling: run.cooldowns[cooldownKey(tile.interact, x, y)] ?? 0,
    affordable: cost >= 0 || run.stats.cash >= -cost,
  };
}

export function move(run: RunState, dir: Direction): RunState {
  // Turning to face a new direction is free; only a real step is a step.
  const turned = run.facing === dir ? run : { ...run, facing: dir };
  const d = DELTA[dir];
  const nx = run.pos.x + d.x;
  const ny = run.pos.y + d.y;
  if (!isWalkable(mapFor(run).rows, nx, ny)) return turned;
  return {
    ...turned,
    pos: { x: nx, y: ny },
    stats: { ...turned.stats, energy: clamp(turned.stats.energy - STEP_ENERGY) },
  };
}

/**
 * A porta-potty is worth exactly as much as you needed it. Walking into one at
 * 10% bladder wastes the trip and the game tells you so; sprinting into one at
 * 95% is the best thing that happens all night.
 */
function resolvePorta(run: RunState): RunState {
  if (run.bladder < BLADDER.pointlessBelow) {
    return toast(
      run,
      "🚽 You stand in line for four minutes, get inside, and realise you didn't actually need to go."
    );
  }
  const t = Math.min(1, run.bladder / 100);
  const { min, max } = BLADDER.reliefSanity;
  const sanity = Math.round(min + (max - min) * t);
  const line =
    run.bladder >= BLADDER.criticalAt
      ? "🚽 You have never been happier to see a plastic box. Genuinely emotional."
      : run.bladder >= BLADDER.urgentAt
        ? "🚽 Eleven minutes in line, forty seconds inside. You come out a new person."
        : "🚽 Precautionary trip. Smart. Unglamorous. Correct.";

  const next = applyEffect(run, { sanity, vibe: -2, bladder: -100 });
  return pushLog(toast(next, line), line);
}

export function interact(run: RunState): RunState {
  const target = facingTarget(run);
  if (!target || target.cooling > 0) return run;

  if (target.id === "porta") {
    const relieved = resolvePorta(run);
    return {
      ...relieved,
      cooldowns: {
        ...relieved.cooldowns,
        [cooldownKey(target.id, target.x, target.y)]: target.def.cooldown,
      },
    };
  }

  if (!target.affordable) {
    return toast(run, target.def.broke ?? "You can't afford that.");
  }

  const { seed, value } = randomInt(run.seed, 0, target.def.lines.length - 1);
  const line = target.def.lines[value];

  let next = applyEffect({ ...run, seed }, { ...target.def.effect });
  next = {
    ...next,
    cooldowns: {
      ...next.cooldowns,
      [cooldownKey(target.id, target.x, target.y)]: target.def.cooldown,
    },
  };
  return pushLog(toast(next, line), line);
}

export function toast(run: RunState, text: string): RunState {
  return { ...run, toast: { text, ttl: 3.2 } };
}

/** Ages cooldowns and the toast. Called once per tick. */
export function tickWorld(run: RunState, dt: number): RunState {
  let cooldowns = run.cooldowns;
  const keys = Object.keys(cooldowns);
  if (keys.length > 0) {
    cooldowns = {};
    for (const k of keys) {
      const left = run.cooldowns[k] - dt;
      if (left > 0) cooldowns[k] = left;
    }
  }
  const toastState = run.toast
    ? run.toast.ttl - dt > 0
      ? { ...run.toast, ttl: run.toast.ttl - dt }
      : null
    : null;
  return { ...run, cooldowns, toast: toastState };
}
