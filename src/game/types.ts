import type { BreakState } from "./setbreak/types";

export type StatKey = "hydration" | "energy" | "vibe" | "sanity";

export interface Stats {
  hydration: number;
  energy: number;
  vibe: number;
  sanity: number;
  cash: number;
}

export type Phase = "lot" | "entry" | "setOne" | "setBreak" | "setTwo" | "encore";

export type Direction = "up" | "down" | "left" | "right";

export type RiskTier = "clean" | "grey" | "hot";

export interface Item {
  id: string;
  name: string;
  emoji: string;
  risk: RiskTier;
  blurb: string;
  use?: Partial<Stats>;
}

/** A stat delta plus optional world effects. Every field is optional. */
export interface Effect {
  hydration?: number;
  energy?: number;
  vibe?: number;
  sanity?: number;
  cash?: number;
  addItem?: string;
  dropItem?: string;
  dropRisk?: RiskTier;
  strike?: number;
  /** Positive fills the bladder, negative relieves it. */
  bladder?: number;
}

export type EndingCause =
  | "hydration"
  | "energy"
  | "vibe"
  | "sanity"
  | "strikes"
  | "survived";

export interface Ending {
  cause: EndingCause;
  title: string;
  epitaph: string;
  phase: Phase;
}

export interface LogEntry {
  id: number;
  text: string;
}

export interface RunState {
  status: "running" | "over";
  phase: Phase;
  /** Seconds elapsed within the current phase. */
  phaseElapsed: number;
  /** Seconds elapsed across the whole run. */
  runElapsed: number;
  stats: Stats;
  inventory: Item[];
  strikes: number;
  log: LogEntry[];
  /** Card currently awaiting a choice, if any. */
  cardId: string | null;
  /** Resolution text awaiting acknowledgement, if any. */
  resolution: string | null;
  /** phaseElapsed at which the next card fires. */
  nextCardAt: number;
  /** Card ids drawn this run, most recent last — used to suppress repeats. */
  drawn: string[];
  ending: Ending | null;
  score: number;
  /** Mulberry32 state. Advancing it is the only source of randomness. */
  seed: number;
  logSeq: number;
  /** Present only during the setBreak phase. */
  break: BreakState | null;
  /** Player position on the current phase's map, in tiles. */
  pos: { x: number; y: number };
  facing: Direction;
  /**
   * Seconds remaining before each world object can be used again, keyed by
   * `${interactionId}@${x},${y}` so two water stations cool down separately.
   */
  cooldowns: Record<string, number>;
  /** Transient one-liner from the last world interaction, shown over the map. */
  toast: { text: string; ttl: number } | null;
  /**
   * Player-initiated pause. Unlike an event card this freezes *everything*,
   * including a running set break — it isn't a game mechanic, it's a way to
   * walk away from the keyboard.
   */
  paused: boolean;
  /**
   * 0–100. Fills on its own and much faster when you drink. Never lethal by
   * itself — it works by accelerating Sanity and Vibe loss, which are.
   */
  bladder: number;
  /** Accidents are once-per-run humiliating, not a repeating tax. */
  hadAccident: boolean;
  /** Everyone wandering the current map. Repopulated on every phase change. */
  npcs: NpcInstance[];
  /** Conversation ids already used this run, so nobody repeats themselves. */
  talkedAbout: string[];
}

export interface NpcInstance {
  id: string;
  x: number;
  y: number;
  facing: Direction;
}

export type Action =
  | { type: "tick"; dt: number }
  | { type: "choose"; index: number }
  | { type: "dismiss" }
  | { type: "useItem"; index: number }
  | { type: "startErrand"; errandId: string }
  | { type: "breakChoice"; index: number }
  | { type: "holdPosition" }
  | { type: "dismissFlash" }
  | { type: "move"; dir: Direction }
  | { type: "interact" }
  | { type: "togglePause" }
  | { type: "wanderNpcs" };
