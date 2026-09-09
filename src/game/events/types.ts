import type { Effect, Phase, RiskTier, RunState } from "../types";

export type CardFlavor = "bit" | "clutch" | "trap" | "gamble";

/** One possible result of a choice. Weighted against its siblings. */
export interface Outcome {
  weight?: number;
  text: string;
  effect?: Effect;
}

export interface Choice {
  label: string;
  /** Short cost hint shown under the label. The magnitude stays hidden. */
  hint?: string;
  /** Choice is shown greyed out and unpickable when this fails. */
  requires?: Requirement;
  outcomes: Outcome[];
}

export interface Requirement {
  minCash?: number;
  hasItem?: string;
  hasRisk?: RiskTier;
  sanityBelow?: number;
  vibeAbove?: number;
  bladderAbove?: number;
}

export interface EventCard {
  id: string;
  /**
   * Fired by walking up to someone rather than by the timer. Conversations are
   * a deliberate player action, so their payouts are not scaled down the way
   * random-event payouts are.
   */
  conversation?: boolean;
  phases: Phase[];
  flavor: CardFlavor;
  weight?: number;
  emoji: string;
  title: string;
  body: string;
  requires?: Requirement;
  choices: Choice[];
}

export function meetsRequirement(req: Requirement | undefined, run: RunState): boolean {
  if (!req) return true;
  if (req.minCash !== undefined && run.stats.cash < req.minCash) return false;
  if (req.hasItem !== undefined && !run.inventory.some((i) => i.id === req.hasItem)) return false;
  if (req.hasRisk !== undefined && !run.inventory.some((i) => i.risk === req.hasRisk)) return false;
  if (req.sanityBelow !== undefined && run.stats.sanity >= req.sanityBelow) return false;
  if (req.vibeAbove !== undefined && run.stats.vibe <= req.vibeAbove) return false;
  if (req.bladderAbove !== undefined && run.bladder <= req.bladderAbove) return false;
  return true;
}
