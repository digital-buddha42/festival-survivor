import type { InteractionId, Zone } from "./world/tiles";
import type { Effect, Phase, StatKey, Stats } from "./types";

/**
 * Every tunable number in the game. Design iteration should never require
 * touching engine logic.
 */

export const STARTING_STATS: Stats = {
  hydration: 80,
  energy: 75,
  vibe: 50,
  sanity: 80,
  cash: 50,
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
  lot: { hydration: 0.06, energy: 0.03, vibe: 0.0, sanity: 0.02 },
  entry: { hydration: 0.07, energy: 0.035, vibe: 0.02, sanity: 0.07 },
  setOne: { hydration: 0.14, energy: 0.07, vibe: -0.01, sanity: 0.085 },
  setBreak: { hydration: 0.07, energy: 0.035, vibe: 0.05, sanity: 0.05 },
  setTwo: { hydration: 0.19, energy: 0.085, vibe: -0.015, sanity: 0.15 },
  encore: { hydration: 0.22, energy: 0.11, vibe: -0.04, sanity: 0.14 },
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
  // Hiding at the edges has to genuinely cost you the show, or standing in the
  // safe spot and topping up is a dominant strategy. It was, at 90% survival.
  open: { vibe: 0.17, sanity: -0.13 },
  neutral: { vibe: 0.08, sanity: -0.02 },
  // The crowd holds Vibe roughly level; only the rail builds it. Otherwise
  // parking mid-crowd is a free ride, which is exactly what the bot found.
  crowd: { vibe: 0.0, sanity: 0.09, hydration: 0.04 },
  rail: { vibe: -0.14, sanity: 0.18, hydration: 0.08, energy: 0.03 },
};

/**
 * Energy burned per tile walked. Small per step, but it prices the map: a
 * round trip from the rail to the water station and back is a real decision
 * rather than a free top-up.
 */
export const STEP_ENERGY = 0.09;

export const ZONE_LABEL: Record<Zone, string> = {
  open: "breathing room",
  neutral: "",
  crowd: "in the crowd",
  rail: "ON THE RAIL",
};

export interface InteractionDef {
  label: string;
  /** Applied on use. Same shape as an event card effect. */
  effect: Effect;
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
    effect: { hydration: 22, bladder: 17 },
    cooldown: 14,
    lines: [
      "💧 You drink until your teeth hurt. Worth it. Mostly.",
      "💧 Lukewarm and tastes like hose. You do not care.",
      "💧 You fill up, drain it, and fill up again. Veteran move, future problem.",
    ],
  },
  vendor: {
    label: "Buy food",
    effect: { energy: 24, cash: -9, bladder: 7 },
    cooldown: 12,
    lines: [
      "🌯 Nine dollars for a burrito the size of a thumb. It helps anyway.",
      "🍕 The slice is cold in the middle. You inhale it standing up.",
      "🌮 Two tacos and a fountain drink you did not think through.",
    ],
    broke: "💸 You count your cash twice. Still not enough.",
  },
  porta: {
    // Effect is computed from how badly you needed it — see `resolvePorta`.
    label: "Wait in line",
    effect: {},
    cooldown: 5,
    lines: [],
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

/**
 * The bladder. Fills passively, fills much faster when you drink, and empties
 * only at a porta-potty.
 *
 * It is deliberately not a death condition. It kills you indirectly, by making
 * Sanity and Vibe bleed while you ignore it — which means the punishment for
 * holding it is that you get worse at everything else, not a sudden loss.
 *
 * The point of the whole system is to put a price on hydration. Water is the
 * cheapest way to stay alive, and this is what it costs.
 */
export const BLADDER = {
  start: 8,
  /** Passive fill per second. ~11 minutes from empty to bursting. */
  fillPerSecond: 0.14,
  /** You notice it. Small Sanity tax. */
  awareAt: 55,
  awareDrain: { sanity: 0.04 },
  /** You are actively thinking about it instead of the band. */
  urgentAt: 76,
  urgentDrain: { sanity: 0.1, vibe: 0.07 },
  /** Emergency. Everything else stops mattering. */
  criticalAt: 92,
  criticalDrain: { sanity: 0.2, vibe: 0.16 },
  /** What a porta-potty is worth, scaled by how badly you needed it. */
  reliefSanity: { min: 1, max: 8 },
  /** Below this you genuinely don't need to go, and the game says so. */
  pointlessBelow: 18,
  /** Hitting 100 without a porta in reach. Once per run. */
  accident: { vibe: -26, sanity: -22 },
};

export const BLADDER_LABEL: Array<{ at: number; text: string; urgent: boolean }> = [
  { at: 92, text: "ABOUT TO BURST", urgent: true },
  { at: 76, text: "need a porta, badly", urgent: true },
  { at: 55, text: "should find a porta", urgent: false },
  { at: 0, text: "", urgent: false },
];

/**
 * Seconds before the same person will talk to you again. Kyle actively walks
 * toward the player, so without this you could stand still and farm him.
 */
export const TALK_COOLDOWN = 70;

/** Milliseconds per grid step. Low enough to feel responsive, not twitchy. */
export const STEP_MS = 110;

/**
 * Multiplier applied to *stat gains* from event card outcomes. Losses are
 * never scaled.
 *
 * The card decks were written when cards were the entire stat economy, so
 * their payouts were sized to keep you alive on their own. Now the overworld
 * does that job, and the two stacked: a simulated careful player finished runs
 * pinned at 100 Vibe and 95 Sanity having used the world six times in
 * seventeen minutes.
 *
 * Rather than re-tune forty cards by hand, gains are scaled here. The design
 * rule this encodes: the world is where you sustain yourself, cards are where
 * things happen to you. Cash and items are untouched — those are the economy,
 * not the life support.
 */
export const CARD_GAIN_SCALE = 0.26;

/** Seconds between event cards, rolled fresh each time. */
export const CARD_INTERVAL = { min: 30, max: 60 };

/** How many recent cards are suppressed from redraw. */
export const RECENCY_WINDOW = 12;

export const SCORING = {
  encoreMultiplier: 2,
  noStrikesBonus: 150,
  perPhaseCleared: 100,
};
