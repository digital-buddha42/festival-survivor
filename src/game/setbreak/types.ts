import type { Effect } from "../types";

export type BreakKind = "long" | "short" | "fake" | "sprint";

export interface BreakDefinition {
  kind: BreakKind;
  weight: number;
  /** Real seconds on the clock. The only number that actually matters. */
  seconds: number;
  /** Seconds the player is *told* they have. Differs from `seconds` on a fake. */
  announced: number;
  label: string;
  emoji: string;
  /** Shown when the break opens. */
  intro: string;
  /** Yards to the other stage. Sprint only. */
  distance?: number;
}

export interface Errand {
  id: string;
  label: string;
  emoji: string;
  /** Seconds off the clock. */
  seconds: number;
  blurb: string;
  cost?: number;
  effect: Effect;
  /** Chance an interruption fires on the way. */
  interruptChance: number;
  /** Text logged on completion. */
  done: string;
  /** Sprint errands operate on distance instead of the errand list. */
  yards?: number;
}

export interface InterruptionChoice {
  label: string;
  hint?: string;
  /** Extra seconds this costs. The clock is running while you decide. */
  seconds: number;
  effect?: Effect;
  text: string;
  /** Abandons the errand in progress. */
  abandons?: boolean;
}

export interface Interruption {
  id: string;
  emoji: string;
  title: string;
  body: string;
  /** Only fires during a sprint when true; excluded from sprints when false. */
  sprintOnly?: boolean;
  choices: InterruptionChoice[];
}

export interface BreakState {
  kind: BreakKind;
  /** Real seconds left. Ground truth. */
  remaining: number;
  /** Seconds left on the announcement. A fake break lies here. */
  announcedRemaining: number;
  /** Set once a fake break has shown its hand. */
  busted: boolean;
  /** Errand in progress. */
  busy: { errandId: string; remaining: number } | null;
  /** Interruption awaiting a choice. The clock does not stop for this. */
  interruptionId: string | null;
  /** Resolution text from the last interruption or errand. */
  flash: string | null;
  doneErrands: string[];
  /** Sprint only: yards still to cover. */
  yardsLeft: number;
  arrived: boolean;
  /** Seconds deliberately banked by holding position. */
  banked: number;
  ended: boolean;
}
