import type { Phase, Stats } from "./types";

/**
 * Every tunable number in the game. Design iteration should never require
 * touching engine logic.
 */

export const STARTING_STATS: Stats = {
  hydration: 80,
  energy: 75,
  vibe: 50,
  sanity: 80,
  cash: 60,
};

export const STAT_MAX = 100;
export const INVENTORY_SIZE = 6;
export const STRIKES_ALLOWED = 3;

export const PHASE_ORDER: Phase[] = [
  "lot",
  "entry",
  "setOne",
  "setBreak",
  "setTwo",
  "encore",
];

/** Payoffs and punishments for the set break crossing. */
export const SET_BREAK = {
  /** Caught mid-errand when the lights drop — you lose your spot. */
  caughtMidErrand: { vibe: -20, sanity: -10 },
  /** The break lied to you and it caught you mid-errand. */
  fakeBreakCaught: { vibe: -30, sanity: -20 },
  /** The break lied, but at least you weren't stuck in a line. */
  fakeBreakStranded: { vibe: -14, sanity: -8 },
  /** Made it across the grounds in time. */
  sprintArrived: { vibe: 45, sanity: 20, energy: -10 },
  /** Your legs gave out halfway to the other stage. */
  sprintFailed: { vibe: -30, sanity: -18, energy: -15 },
  /** Seconds of unused clock per point of vibe, when holding position. */
  bankedSecondsPerVibe: 5,
};

/** Real seconds per phase. Full run is a shade under 19 minutes. */
export const PHASE_SECONDS: Record<Phase, number> = {
  lot: 240,
  entry: 60,
  setOne: 300,
  setBreak: 150,
  setTwo: 300,
  encore: 90,
};

export const PHASE_META: Record<Phase, { name: string; emoji: string; blurb: string }> = {
  lot: { name: "The Lot", emoji: "🌤️", blurb: "Doors aren't for a while. Gear up." },
  entry: { name: "Entry", emoji: "🚪", blurb: "Bag check. Act normal." },
  setOne: { name: "Set One", emoji: "🎸", blurb: "They opened with the good one." },
  setBreak: { name: "Set Break", emoji: "⏱️", blurb: "The lights came half up. Move." },
  setTwo: { name: "Set Two", emoji: "🌌", blurb: "This is where it gets weird." },
  encore: { name: "Encore", emoji: "✨", blurb: "One more. Make it count." },
};

/**
 * Points of each stat lost per second, by phase.
 * Negative means the stat *gains* — vibe climbs while the band is playing.
 */
export const DRAIN: Record<Phase, Record<keyof Omit<Stats, "cash">, number>> = {
  lot: { hydration: 0.05, energy: 0.025, vibe: 0.0, sanity: 0.015 },
  entry: { hydration: 0.06, energy: 0.03, vibe: 0.02, sanity: 0.06 },
  setOne: { hydration: 0.1, energy: 0.055, vibe: -0.01, sanity: 0.055 },
  setBreak: { hydration: 0.06, energy: 0.03, vibe: 0.05, sanity: 0.04 },
  setTwo: { hydration: 0.13, energy: 0.08, vibe: -0.015, sanity: 0.1 },
  encore: { hydration: 0.15, energy: 0.11, vibe: -0.04, sanity: 0.09 },
};

/** Stat interactions, applied as multipliers on top of the base drain. */
export const THRESHOLDS = {
  /** Below this hydration, energy burns twice as fast. */
  parchedAt: 25,
  parchedEnergyMultiplier: 2,
  /** Below this sanity, vibe bleeds passively. */
  unravelingAt: 25,
  unravelingVibeDrain: 0.06,
  /** Above this vibe, nothing gets to you. */
  lockedInAt: 75,
  lockedInSanityMultiplier: 0.6,
};

/** Seconds between event cards, rolled fresh each time. */
export const CARD_INTERVAL = { min: 30, max: 60 };

/** How many recent cards are suppressed from redraw. */
export const RECENCY_WINDOW = 12;

export const SCORING = {
  encoreMultiplier: 2,
  noStrikesBonus: 150,
  perPhaseCleared: 100,
};
