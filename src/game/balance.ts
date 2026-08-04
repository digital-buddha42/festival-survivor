import type { InteractionId, Zone } from "./world/tiles";
import type { Phase, StatKey, Stats } from "./types";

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

/** Phases where the band is playing, so where position on the floor matters. */
export const BAND_PHASES: Phase[] = ["setOne", "setTwo", "encore"];

/**
 * Per-second stat deltas layered on top of `DRAIN`, by the zone you're
 * standing in. Positive drains, negative restores — same sign convention as
 * `DRAIN`.
 *
 * This is the core spatial trade: the rail pays Vibe and charges Sanity, the
 * open edges do the reverse. Neither is a safe place to park.
 *
 * The Vibe component only applies while the band is playing — standing in a
 * field in the lot shouldn't cost you anything.
 */
export const ZONE_EFFECT: Record<Zone, Partial<Record<StatKey, number>>> = {
  open: { vibe: 0.06, sanity: -0.07 },
  neutral: {},
  crowd: { vibe: -0.05, sanity: 0.05, hydration: 0.03 },
  rail: { vibe: -0.11, sanity: 0.1, hydration: 0.06, energy: 0.02 },
};

export const ZONE_LABEL: Record<Zone, string> = {
  open: "breathing room",
  neutral: "",
  crowd: "in the crowd",
  rail: "ON THE RAIL",
};

export interface InteractionDef {
  label: string;
  /** Applied on use. Same shape as an event card effect. */
  effect: Partial<Stats>;
  /** Seconds before this object can be used again. */
  cooldown: number;
  /** Rotating flavour so a repeated interaction doesn't read identically. */
  lines: string[];
  /** Shown instead of the effect when you can't afford it. */
  broke?: string;
}

export const INTERACTIONS: Record<InteractionId, InteractionDef> = {
  water: {
    label: "Drink",
    effect: { hydration: 22 },
    cooldown: 10,
    lines: [
      "💧 You drink until your teeth hurt. Worth it.",
      "💧 Lukewarm and tastes like hose. You do not care.",
      "💧 You fill up, drain it, and fill up again. Veteran move.",
    ],
  },
  vendor: {
    label: "Buy food",
    effect: { energy: 24, cash: -9 },
    cooldown: 12,
    lines: [
      "🌯 Nine dollars for a burrito the size of a thumb. It helps anyway.",
      "🍕 The slice is cold in the middle. You inhale it standing up.",
      "🌮 Two tacos and a paper towel. Genuinely restorative.",
    ],
    broke: "💸 You count your cash twice. Still not enough.",
  },
  porta: {
    label: "Wait in line",
    effect: { sanity: 14, vibe: -3 },
    cooldown: 18,
    lines: [
      "🚽 Eleven minutes in line. You come out a calmer person.",
      "🚽 You hold your breath the entire time and emerge reborn.",
      "🚽 Someone left a headlamp on the hook. Small kindnesses.",
    ],
  },
  merch: {
    label: "Buy a shirt",
    effect: { cash: -25, vibe: 12, sanity: 6 },
    cooldown: 45,
    lines: [
      "👕 Twenty-five for a shirt you'll wear until it disintegrates.",
      "👕 The design is objectively bad. You love it unconditionally.",
      "👕 Last one in your size. That's a sign and you know it.",
    ],
    broke: "💸 You look at the price, then at your wallet, then walk away.",
  },
  camp: {
    label: "Sit down",
    effect: { energy: 12, sanity: 10 },
    cooldown: 25,
    lines: [
      "⛺ You sit on a cooler for four minutes and it resets your entire life.",
      "⛺ Somebody hands you a folding chair without a word. Legends.",
      "⛺ You lie in the grass and stare at nothing. Highly effective.",
    ],
  },
};

/** Milliseconds per grid step. Low enough to feel responsive, not twitchy. */
export const STEP_MS = 110;

/** Seconds between event cards, rolled fresh each time. */
export const CARD_INTERVAL = { min: 30, max: 60 };

/** How many recent cards are suppressed from redraw. */
export const RECENCY_WINDOW = 12;

export const SCORING = {
  encoreMultiplier: 2,
  noStrikesBonus: 150,
  perPhaseCleared: 100,
};
