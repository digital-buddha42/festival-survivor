import {
  CARD_INTERVAL,
  DRAIN,
  INVENTORY_SIZE,
  PHASE_ORDER,
  PHASE_SECONDS,
  SCORING,
  STARTING_STATS,
  STAT_MAX,
  STRIKES_ALLOWED,
  THRESHOLDS,
} from "./balance";
import { cardById, drawCard } from "./events/deck";
import { meetsRequirement, type Choice, type EventCard } from "./events/types";
import { itemById } from "./items";
import { randomInt, weightedIndex } from "./rng";
import type { Action, Effect, Ending, EndingCause, Phase, RunState, Stats } from "./types";

const ENDINGS: Record<Exclude<EndingCause, "survived">, { title: string; epitaph: string }> = {
  hydration: {
    title: "HEATSTROKE",
    epitaph:
      "You went down in a field with a beer in your hand and no water in your body. The medics were very kind about it, which was the worst part.",
  },
  energy: {
    title: "BONKED",
    epitaph:
      "Your legs simply stopped participating. You sat down on the grass \"for one song\" at 9:40pm and that was the end of your night.",
  },
  vibe: {
    title: "CHECKED OUT",
    epitaph:
      "At some point you stopped listening to the music. You were just standing in a crowd, in the dark, thinking about parking. You left before the encore.",
  },
  sanity: {
    title: "LOST THE PLOT",
    epitaph:
      "The crowd stopped being people. You found a fence, sat against it, and stayed there. Somebody's crew walked you to a shuttle. You're fine. You're fine.",
  },
  strikes: {
    title: "EJECTED",
    epitaph:
      "Three strikes. Officer Henderson walked you to the gate personally and didn't say anything, which was somehow worse than if he had.",
  },
};

const SURVIVED = {
  title: "YOU MADE IT",
  epitaph:
    "Lights up. Ears ringing. Everything hurts and you are already checking dates for the next one.",
};

const clamp = (n: number) => Math.max(0, Math.min(STAT_MAX, n));

export function createRun(seed = Date.now() >>> 0): RunState {
  const base: RunState = {
    status: "running",
    phase: PHASE_ORDER[0],
    phaseElapsed: 0,
    runElapsed: 0,
    stats: { ...STARTING_STATS },
    inventory: [],
    strikes: 0,
    log: [],
    cardId: null,
    resolution: null,
    nextCardAt: 0,
    drawn: [],
    ending: null,
    score: 0,
    seed: seed >>> 0,
    logSeq: 0,
  };
  const scheduled = scheduleNextCard(base, 0);
  return pushLog(scheduled, "🎪 You're in the lot. Doors in a few hours.");
}

function pushLog(run: RunState, text: string): RunState {
  return {
    ...run,
    logSeq: run.logSeq + 1,
    log: [{ id: run.logSeq + 1, text }, ...run.log].slice(0, 8),
  };
}

function scheduleNextCard(run: RunState, from: number): RunState {
  const { seed, value } = randomInt(run.seed, CARD_INTERVAL.min, CARD_INTERVAL.max);
  return { ...run, seed, nextCardAt: from + value };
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
  };
}

function drainFor(run: RunState, dt: number): Stats {
  const base = DRAIN[run.phase];
  const s = run.stats;

  const energyMult = s.hydration < THRESHOLDS.parchedAt ? THRESHOLDS.parchedEnergyMultiplier : 1;
  const sanityMult = s.vibe > THRESHOLDS.lockedInAt ? THRESHOLDS.lockedInSanityMultiplier : 1;
  const vibeExtra = s.sanity < THRESHOLDS.unravelingAt ? THRESHOLDS.unravelingVibeDrain : 0;

  return {
    hydration: clamp(s.hydration - base.hydration * dt),
    energy: clamp(s.energy - base.energy * energyMult * dt),
    vibe: clamp(s.vibe - (base.vibe + vibeExtra) * dt),
    sanity: clamp(s.sanity - base.sanity * sanityMult * dt),
    cash: s.cash,
  };
}

function lethalCause(run: RunState): Exclude<EndingCause, "survived"> | null {
  if (run.strikes >= STRIKES_ALLOWED) return "strikes";
  if (run.stats.hydration <= 0) return "hydration";
  if (run.stats.energy <= 0) return "energy";
  if (run.stats.sanity <= 0) return "sanity";
  if (run.stats.vibe <= 0) return "vibe";
  return null;
}

function scoreRun(run: RunState, cause: EndingCause): number {
  const cleared = PHASE_ORDER.indexOf(run.phase);
  const survivingStats =
    run.stats.hydration + run.stats.energy + run.stats.vibe + run.stats.sanity;
  let score = Math.round(survivingStats) + run.stats.cash + cleared * SCORING.perPhaseCleared;
  if (cause === "survived") score *= SCORING.encoreMultiplier;
  if (run.strikes === 0) score += SCORING.noStrikesBonus;
  return Math.max(0, score);
}

function endRun(run: RunState, cause: EndingCause): RunState {
  const copy = cause === "survived" ? SURVIVED : ENDINGS[cause];
  const ending: Ending = { cause, phase: run.phase, ...copy };
  return {
    ...run,
    status: "over",
    cardId: null,
    resolution: null,
    ending,
    score: scoreRun(run, cause),
  };
}

/** Ends the run if any stat has bottomed out. Otherwise returns unchanged. */
function checkDeath(run: RunState): RunState {
  const cause = lethalCause(run);
  return cause ? endRun(run, cause) : run;
}

function advancePhase(run: RunState): RunState {
  const idx = PHASE_ORDER.indexOf(run.phase);
  const next: Phase | undefined = PHASE_ORDER[idx + 1];
  if (!next) return endRun(run, "survived");
  const moved: RunState = { ...run, phase: next, phaseElapsed: 0 };
  return scheduleNextCard(pushLog(moved, phaseAnnouncement(next)), 0);
}

function phaseAnnouncement(phase: Phase): string {
  switch (phase) {
    case "entry":
      return "🚪 Doors. The line is enormous.";
    case "setOne":
      return "🎸 Lights down. Here we go.";
    case "setBreak":
      return "⏱️ Set break. The clock is running.";
    case "setTwo":
      return "🌌 Second set. This is the one.";
    case "encore":
      return "✨ House lights stayed down. They're coming back.";
    default:
      return "🎪 The lot.";
  }
}

/** True while the game is waiting on the player and the clock should hold. */
export function isPaused(run: RunState): boolean {
  return run.status === "over" || run.cardId !== null || run.resolution !== null;
}

export function activeCard(run: RunState): EventCard | null {
  return run.cardId ? cardById(run.cardId) ?? null : null;
}

export function choiceEnabled(run: RunState, choice: Choice): boolean {
  return meetsRequirement(choice.requires, run);
}

export function reduce(run: RunState, action: Action): RunState {
  if (run.status === "over") return run;

  switch (action.type) {
    case "tick": {
      if (isPaused(run)) return run;
      const dt = action.dt;
      let next: RunState = {
        ...run,
        stats: drainFor(run, dt),
        phaseElapsed: run.phaseElapsed + dt,
        runElapsed: run.runElapsed + dt,
      };

      const dead = checkDeath(next);
      if (dead.status === "over") return dead;

      if (next.phaseElapsed >= PHASE_SECONDS[next.phase]) return advancePhase(next);

      if (next.phaseElapsed >= next.nextCardAt) {
        const { seed, card } = drawCard(next);
        next = { ...next, seed };
        if (card) {
          next = { ...next, cardId: card.id, drawn: [...next.drawn, card.id] };
        } else {
          next = scheduleNextCard(next, next.phaseElapsed);
        }
      }
      return next;
    }

    case "choose": {
      const card = activeCard(run);
      if (!card) return run;
      const choice = card.choices[action.index];
      if (!choice || !choiceEnabled(run, choice)) return run;

      const { seed, value } = weightedIndex(
        run.seed,
        choice.outcomes.map((o) => o.weight ?? 1)
      );
      const outcome = choice.outcomes[Math.max(0, value)];

      let next = applyEffect({ ...run, seed }, outcome.effect);
      next = { ...next, cardId: null, resolution: outcome.text };
      next = pushLog(next, `${card.emoji} ${card.title} — ${choice.label}`);
      return checkDeath(next);
    }

    case "dismiss": {
      if (!run.resolution) return run;
      return scheduleNextCard({ ...run, resolution: null }, run.phaseElapsed);
    }

    case "useItem": {
      const item = run.inventory[action.index];
      if (!item || !item.use) return run;
      let next = applyEffect(run, { ...item.use });
      next = { ...next, inventory: next.inventory.filter((_, i) => i !== action.index) };
      next = pushLog(next, `${item.emoji} Used ${item.name}.`);
      return checkDeath(next);
    }

    default:
      return run;
  }
}
