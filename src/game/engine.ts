import {
  BLADDER,
  CARD_GAIN_SCALE,
  CARD_INTERVAL,
  DRAIN,
  PHASE_ORDER,
  PHASE_SECONDS,
  SCORING,
  STARTING_STATS,
  STRIKES_ALLOWED,
  TALK_COOLDOWN,
  THRESHOLDS,
} from "./balance";
import { applyEffect, clamp, pushLog, scaleGains } from "./core";
import { cardById, drawCard } from "./events/deck";
import { meetsRequirement, type Choice, type EventCard } from "./events/types";
import { randomInt, weightedIndex } from "./rng";
import {
  dismissFlash,
  holdPosition,
  resolveInterruption,
  rollBreak,
  startErrand,
  tickBreak,
} from "./setbreak/logic";
import type { Action, Ending, EndingCause, Phase, RunState, Stats } from "./types";
import { interact, move, spawnFor, tickWorld, zoneDrain } from "./world/logic";
import {
  facingNpc,
  pickConversation,
  populateNpcs,
  talkCooldownKey,
  talkCooling,
  wanderNpcs,
} from "./world/npcLogic";

export { applyEffect };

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
    break: null,
    pos: spawnFor(PHASE_ORDER[0]),
    facing: "down",
    cooldowns: {},
    toast: null,
    paused: false,
    bladder: BLADDER.start,
    hadAccident: false,
    npcs: [],
    talkedAbout: [],
  };
  const placed = populateNpcs(base.phase, base.seed);
  const peopled: RunState = { ...base, seed: placed.seed, npcs: placed.npcs };
  const scheduled = scheduleNextCard(peopled, 0);
  return pushLog(scheduled, "🎪 You're in the lot. Doors in a few hours.");
}

function scheduleNextCard(run: RunState, from: number): RunState {
  const { seed, value } = randomInt(run.seed, CARD_INTERVAL.min, CARD_INTERVAL.max);
  return { ...run, seed, nextCardAt: from + value };
}

/** Extra drain from ignoring the bladder. Escalates in bands, not smoothly. */
function bladderDrain(run: RunState): { sanity: number; vibe: number } {
  const b = run.bladder;
  if (b >= BLADDER.criticalAt) return { ...BLADDER.criticalDrain };
  if (b >= BLADDER.urgentAt) return { ...BLADDER.urgentDrain };
  if (b >= BLADDER.awareAt) return { sanity: BLADDER.awareDrain.sanity, vibe: 0 };
  return { sanity: 0, vibe: 0 };
}

function drainFor(run: RunState, dt: number): Stats {
  const base = DRAIN[run.phase];
  const zone = zoneDrain(run);
  const bladder = bladderDrain(run);
  const s = run.stats;

  const energyMult = s.hydration < THRESHOLDS.parchedAt ? THRESHOLDS.parchedEnergyMultiplier : 1;
  const sanityMult = s.vibe > THRESHOLDS.lockedInAt ? THRESHOLDS.lockedInSanityMultiplier : 1;
  const vibeExtra = s.sanity < THRESHOLDS.unravelingAt ? THRESHOLDS.unravelingVibeDrain : 0;

  const hydration = base.hydration + (zone.hydration ?? 0);
  const energy = base.energy + (zone.energy ?? 0);
  const vibe = base.vibe + vibeExtra + (zone.vibe ?? 0) + bladder.vibe;
  const sanity = base.sanity + (zone.sanity ?? 0) + bladder.sanity;

  return {
    hydration: clamp(s.hydration - hydration * dt),
    energy: clamp(s.energy - energy * energyMult * dt),
    vibe: clamp(s.vibe - vibe * dt),
    sanity: clamp(s.sanity - sanity * sanityMult * dt),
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

const ACCIDENT_LINES = [
  "💦 You didn't make it. Nobody saw. You are almost certain nobody saw.",
  "💦 It happens. In a field. In the dark. To a grown adult. To you, specifically.",
  "💦 You make peace with it somewhere around the second chorus.",
];

/**
 * The bladder hitting 100. Fires once per run — a repeating tax would just be
 * a slow death, and the joke only works the first time anyway.
 */
function checkAccident(run: RunState): RunState {
  if (run.hadAccident || run.bladder < 100) return run;
  const { seed, value } = randomInt(run.seed, 0, ACCIDENT_LINES.length - 1);
  const line = ACCIDENT_LINES[value];
  const next = applyEffect({ ...run, seed }, { ...BLADDER.accident, bladder: -100 });
  return pushLog({ ...next, hadAccident: true, toast: { text: line, ttl: 4.5 } }, line);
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
  const moved: RunState = {
    ...run,
    phase: next,
    phaseElapsed: 0,
    break: null,
    // A new phase is a new map, so position and every object cooldown reset.
    pos: spawnFor(next),
    facing: "down",
    cooldowns: {},
    toast: null,
  };
  const repopulated = populateNpcs(next, moved.seed);
  const announced = pushLog(
    { ...moved, seed: repopulated.seed, npcs: repopulated.npcs },
    phaseAnnouncement(next)
  );
  if (next === "setBreak") return rollBreak(announced);
  return scheduleNextCard(announced, 0);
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

/**
 * True while the game is waiting on the player and the clock should hold.
 * Note that an in-progress set break is never paused — not even while an
 * interruption is on screen. That is the entire point of the set break.
 */
export function isPaused(run: RunState): boolean {
  if (run.status === "over") return true;
  if (run.paused) return true;
  if (run.phase === "setBreak") return run.break?.ended ?? false;
  return run.cardId !== null || run.resolution !== null;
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
      let next: RunState = tickWorld(
        {
          ...run,
          stats: drainFor(run, dt),
          bladder: clamp(run.bladder + BLADDER.fillPerSecond * dt),
          phaseElapsed: run.phaseElapsed + dt,
          runElapsed: run.runElapsed + dt,
        },
        dt
      );
      next = checkAccident(next);

      // The break runs its own clock and its own menu instead of drawing cards.
      if (next.phase === "setBreak") return checkDeath(tickBreak(next, dt));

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

      const effect =
        outcome.effect && !card.conversation
          ? scaleGains(outcome.effect, CARD_GAIN_SCALE)
          : outcome.effect;
      let next = applyEffect({ ...run, seed }, effect);
      next = { ...next, cardId: null, resolution: outcome.text };
      next = pushLog(next, `${card.emoji} ${card.title} — ${choice.label}`);
      return checkDeath(next);
    }

    case "dismiss": {
      if (run.break?.ended) return advancePhase(run);
      if (!run.resolution) return run;
      return scheduleNextCard({ ...run, resolution: null }, run.phaseElapsed);
    }

    case "togglePause":
      return { ...run, paused: !run.paused };

    case "move": {
      if (isPaused(run) || run.break) return run;
      return move(run, action.dir);
    }

    case "interact": {
      if (isPaused(run) || run.break) return run;
      const met = facingNpc(run);
      if (met) {
        if (talkCooling(run, met.npc.id) > 0) return run;
        const { seed, cardId } = pickConversation(run, met.def);
        return {
          ...run,
          seed,
          cardId,
          talkedAbout: [...run.talkedAbout, cardId],
          cooldowns: { ...run.cooldowns, [talkCooldownKey(met.npc.id)]: TALK_COOLDOWN },
        };
      }
      return checkDeath(interact(run));
    }

    case "wanderNpcs": {
      if (isPaused(run)) return run;
      return wanderNpcs(run);
    }

    case "startErrand":
      return startErrand(run, action.errandId);

    case "breakChoice":
      return checkDeath(resolveInterruption(run, action.index));

    case "holdPosition":
      return holdPosition(run);

    case "dismissFlash":
      return dismissFlash(run);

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
