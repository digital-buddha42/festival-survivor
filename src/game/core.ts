import { INVENTORY_SIZE, STAT_MAX } from "./balance";
import { itemById } from "./items";
import type { Effect, RunState, Stats } from "./types";

/** Shared state helpers. Lives apart from the engine so set break can use them
 * without the two modules importing each other. */

export const clamp = (n: number) => Math.max(0, Math.min(STAT_MAX, n));

const SCALED_KEYS = ["hydration", "energy", "vibe", "sanity", "bladder"] as const;

/**
 * Scales the positive stat swings of an effect, leaving penalties at full
 * strength. Used on event card outcomes so cards read as volatility rather
 * than as a reliable way to refill. Cash, items and strikes pass through.
 */
export function scaleGains(effect: Effect, factor: number): Effect {
  const out: Effect = { ...effect };
  for (const key of SCALED_KEYS) {
    const value = out[key];
    // A "gain" is whatever helps you, and for the bladder that's a decrease.
    const helps = key === "bladder" ? -1 : 1;
    if (value !== undefined && value * helps > 0) {
      out[key] = Math.round(value * factor);
    }
  }
  return out;
}

export function pushLog(run: RunState, text: string): RunState {
  return {
    ...run,
    logSeq: run.logSeq + 1,
    log: [{ id: run.logSeq + 1, text }, ...run.log].slice(0, 8),
  };
}

/** Applies a stat/world effect. Does not check for death — callers do that. */
export function applyEffect(run: RunState, effect: Effect | undefined): RunState {
  if (!effect) return run;
  const stats: Stats = { ...run.stats };
  if (effect.hydration) stats.hydration = clamp(stats.hydration + effect.hydration);
  if (effect.energy) stats.energy = clamp(stats.energy + effect.energy);
  if (effect.vibe) stats.vibe = clamp(stats.vibe + effect.vibe);
  if (effect.sanity) stats.sanity = clamp(stats.sanity + effect.sanity);
  if (effect.cash) stats.cash = Math.max(0, stats.cash + effect.cash);

  let inventory = run.inventory;
  if (effect.dropItem) {
    const idx = inventory.findIndex((i) => i.id === effect.dropItem);
    if (idx >= 0) inventory = inventory.filter((_, i) => i !== idx);
  }
  if (effect.dropRisk) {
    const idx = inventory.findIndex((i) => i.risk === effect.dropRisk);
    if (idx >= 0) inventory = inventory.filter((_, i) => i !== idx);
  }
  if (effect.addItem) {
    const item = itemById(effect.addItem);
    if (item && inventory.length < INVENTORY_SIZE) inventory = [...inventory, item];
  }

  return {
    ...run,
    stats,
    inventory,
    strikes: run.strikes + (effect.strike ?? 0),
    bladder: effect.bladder ? clamp(run.bladder + effect.bladder) : run.bladder,
  };
}
