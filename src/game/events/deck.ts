import { RECENCY_WINDOW } from "../balance";
import { weightedIndex } from "../rng";
import type { RunState } from "../types";
import { BLADDER_CARDS } from "./cards.bladder";
import { ENCORE_CARDS } from "./cards.encore";
import { ENTRY_CARDS } from "./cards.entry";
import { LOT_CARDS } from "./cards.lot";
import { NPC_CARDS } from "./cards.npc";
import { SHOW_CARDS } from "./cards.show";
import { meetsRequirement, type EventCard } from "./types";

export const ALL_CARDS: EventCard[] = [
  ...LOT_CARDS,
  ...ENTRY_CARDS,
  ...SHOW_CARDS,
  ...ENCORE_CARDS,
  ...BLADDER_CARDS,
];

/**
 * NPC conversations are addressable by id but deliberately absent from
 * ALL_CARDS: they fire when you walk up to someone, never on the timer.
 */
const BY_ID = new Map([...ALL_CARDS, ...NPC_CARDS].map((c) => [c.id, c]));

export function cardById(id: string): EventCard | undefined {
  return BY_ID.get(id);
}

/**
 * Draws a card legal for the current phase and run state, avoiding anything
 * seen in the last RECENCY_WINDOW draws. Falls back to ignoring recency rather
 * than returning nothing, so a long run never runs dry.
 */
export function drawCard(run: RunState): { seed: number; card: EventCard | null } {
  const legal = ALL_CARDS.filter(
    (c) => c.phases.includes(run.phase) && meetsRequirement(c.requires, run)
  );
  if (legal.length === 0) return { seed: run.seed, card: null };

  const recent = new Set(run.drawn.slice(-RECENCY_WINDOW));
  const fresh = legal.filter((c) => !recent.has(c.id));
  const pool = fresh.length > 0 ? fresh : legal;

  const { seed, value } = weightedIndex(
    run.seed,
    pool.map((c) => c.weight ?? 1)
  );
  return { seed, card: value >= 0 ? pool[value] : null };
}
