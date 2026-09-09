import { SET_BREAK } from "../balance";
import { applyEffect, pushLog } from "../core";
import { nextRandom, weightedIndex } from "../rng";
import type { RunState } from "../types";
import {
  BREAK_TYPES,
  ERRAND_BY_ID,
  ERRANDS,
  INTERRUPTION_BY_ID,
  INTERRUPTIONS,
  SPRINT_ACTIONS,
} from "./data";
import type { BreakDefinition, BreakState, Errand } from "./types";

export function breakDefinition(kind: string): BreakDefinition {
  return BREAK_TYPES.find((b) => b.kind === kind)!;
}

export function rollBreak(run: RunState): RunState {
  const { seed, value } = weightedIndex(
    run.seed,
    BREAK_TYPES.map((b) => b.weight)
  );
  const def = BREAK_TYPES[Math.max(0, value)];
  const state: BreakState = {
    kind: def.kind,
    remaining: def.seconds,
    announcedRemaining: def.announced,
    busted: false,
    busy: null,
    interruptionId: null,
    flash: null,
    doneErrands: [],
    yardsLeft: def.distance ?? 0,
    arrived: false,
    banked: 0,
    ended: false,
  };
  return pushLog({ ...run, seed, break: state }, `${def.emoji} Set break — ${def.label}.`);
}

/** Errands offered right now. Sprints replace the menu with pace choices. */
export function availableErrands(run: RunState): Errand[] {
  const br = run.break;
  if (!br) return [];
  if (br.kind === "sprint") return SPRINT_ACTIONS;
  return ERRANDS.filter((e) => !br.doneErrands.includes(e.id));
}

export function canAfford(run: RunState, errand: Errand): boolean {
  return errand.cost === undefined || run.stats.cash >= errand.cost;
}

export function startErrand(run: RunState, errandId: string): RunState {
  const br = run.break;
  if (!br || br.ended || br.busy || br.interruptionId) return run;
  const errand = ERRAND_BY_ID.get(errandId);
  if (!errand || !canAfford(run, errand)) return run;

  const roll = nextRandom(run.seed);
  let next: RunState = { ...run, seed: roll.seed, break: { ...br, flash: null } };

  if (roll.value < errand.interruptChance) {
    const pool = INTERRUPTIONS.filter((i) =>
      br.kind === "sprint" ? true : !i.sprintOnly
    );
    const pick = weightedIndex(
      next.seed,
      pool.map(() => 1)
    );
    const interruption = pool[Math.max(0, pick.value)];
    return {
      ...next,
      seed: pick.seed,
      break: {
        ...next.break!,
        busy: { errandId, remaining: errand.seconds },
        interruptionId: interruption.id,
      },
    };
  }

  return {
    ...next,
    break: { ...next.break!, busy: { errandId, remaining: errand.seconds } },
  };
}

export function resolveInterruption(run: RunState, choiceIndex: number): RunState {
  const br = run.break;
  if (!br || !br.interruptionId) return run;
  const interruption = INTERRUPTION_BY_ID.get(br.interruptionId);
  const choice = interruption?.choices[choiceIndex];
  if (!interruption || !choice) return run;

  let next = applyEffect(run, choice.effect);
  const state = next.break!;
  // The clock does not stop for a decision — the choice's cost comes straight
  // off the remaining time.
  const remaining = Math.max(0, state.remaining - choice.seconds);

  return {
    ...next,
    break: {
      ...state,
      remaining,
      announcedRemaining: Math.max(0, state.announcedRemaining - choice.seconds),
      interruptionId: null,
      busy: choice.abandons ? null : state.busy,
      flash: choice.text,
    },
  };
}

/** Bank the rest of the break and stand your ground. */
export function holdPosition(run: RunState): RunState {
  const br = run.break;
  if (!br || br.ended || br.busy || br.interruptionId) return run;
  // Guard against a second call zeroing out the time already banked.
  if (br.banked > 0 || br.remaining <= 0) return run;
  return {
    ...run,
    break: { ...br, banked: br.remaining, remaining: 0 },
  };
}

export function dismissFlash(run: RunState): RunState {
  const br = run.break;
  if (!br) return run;
  return { ...run, break: { ...br, flash: null } };
}

/**
 * Advances the break clock. Returns the run with `break.ended` set once the
 * band comes back on, at which point the engine moves to set two.
 */
export function tickBreak(run: RunState, dt: number): RunState {
  const br = run.break;
  if (!br || br.ended) return run;

  const remaining = Math.max(0, br.remaining - dt);
  const announcedRemaining = Math.max(0, br.announcedRemaining - dt);
  let next: RunState = { ...run, break: { ...br, remaining, announcedRemaining } };

  // An errand only progresses while you aren't stuck talking to somebody.
  if (br.busy && !br.interruptionId) {
    const left = br.busy.remaining - dt;
    if (left <= 0) {
      const errand = ERRAND_BY_ID.get(br.busy.errandId)!;
      next = applyEffect(next, errand.effect);
      const state = next.break!;
      const yardsLeft = Math.max(0, state.yardsLeft - (errand.yards ?? 0));
      next = {
        ...next,
        break: {
          ...state,
          busy: null,
          yardsLeft,
          arrived: state.kind === "sprint" && yardsLeft <= 0,
          flash: errand.done,
          doneErrands: [...state.doneErrands, errand.id],
        },
      };
    } else {
      next = { ...next, break: { ...next.break!, busy: { ...br.busy, remaining: left } } };
    }
  }

  const state = next.break!;
  if (state.remaining <= 0 && !state.ended) {
    return concludeBreak(next);
  }
  return next;
}

/** The band comes back on whether you're ready or not. */
function concludeBreak(run: RunState): RunState {
  const br = run.break!;
  let next = run;
  let message: string;

  const fake = br.kind === "fake";

  if (br.kind === "sprint") {
    if (br.arrived) {
      next = applyEffect(next, SET_BREAK.sprintArrived);
      message =
        "🚨 You made it. You are sweating through your shirt at the rail of a stage you had no business reaching, and the opener is four bars in.";
    } else {
      next = applyEffect(next, SET_BREAK.sprintFailed);
      message = `🚨 Your legs gave out ${Math.ceil(br.yardsLeft)} yards from the other stage. You watch the opener from a field, hands on your knees, listening to a band you can't see.`;
    }
  } else if (br.busy) {
    // Caught mid-errand. A fake break makes this considerably worse.
    next = applyEffect(next, fake ? SET_BREAK.fakeBreakCaught : SET_BREAK.caughtMidErrand);
    message = fake
      ? "🔴 The lights drop. That was not a twenty-five minute break. That was six minutes, and you are still in a line, facing the wrong way, listening to the second set start without you."
      : "⏱️ The lights drop while you're still mid-errand. By the time you get back, your spot belongs to a couple who are very sorry and not moving.";
  } else if (br.banked > 0) {
    // Holding position is always the safe play — including against a fake.
    const vibe = Math.round(br.banked / SET_BREAK.bankedSecondsPerVibe);
    next = applyEffect(next, { vibe });
    message = fake
      ? `🔴 The lights drop six minutes in. It was never a long break — and you were standing exactly where you meant to be. Half your section is still in line. +${vibe} vibe.`
      : `⏱️ You held your ground and the band walked back out to find you exactly where you wanted to be. +${vibe} vibe.`;
  } else if (fake) {
    next = applyEffect(next, SET_BREAK.fakeBreakStranded);
    message =
      "🔴 That was not twenty-five minutes. The lights drop while you're wandering back and you take the last thirty yards at a dead run, arriving to find your spot gone.";
  } else {
    message = "⏱️ You get back with seconds to spare. Second set. Here we go.";
  }

  return pushLog(
    { ...next, break: { ...next.break!, ended: true, busted: br.kind === "fake" } },
    message
  );
}

/** What the timer should display. A fake break shows the lie until it doesn't. */
export function displayedSeconds(br: BreakState): number {
  return br.kind === "fake" ? br.announcedRemaining : br.remaining;
}

export function breakLabel(br: BreakState): BreakDefinition {
  return breakDefinition(br.kind);
}
