import type { Phase } from "../types";

/**
 * The recurring cast. Each one wanders its maps and, when you talk to it,
 * draws from its own pool of event cards — so NPC conversations get choices,
 * requirements and weighted outcomes for free rather than needing a second
 * dialogue system.
 */

export type NpcId = "kyle" | "henderson" | "zara" | "deb" | "guy";

export interface NpcDef {
  id: NpcId;
  name: string;
  /** Shown in the interact prompt. */
  title: string;
  phases: Phase[];
  /** Tiles moved per wander tick. Henderson patrols; Deb barely moves. */
  restlessness: number;
  /** Card pool drawn from on interaction. */
  cards: string[];
  /** Kyle finds you. You do not find Kyle. */
  seeksPlayer?: boolean;
}

export const NPCS: NpcDef[] = [
  {
    id: "kyle",
    name: "Kyle",
    title: "KYLE",
    phases: ["lot", "entry", "setOne", "setTwo", "encore"],
    restlessness: 1,
    seeksPlayer: true,
    cards: ["npc.kyle.story", "npc.kyle.borrow", "npc.kyle.miracle", "npc.kyle.crystal"],
  },
  {
    id: "henderson",
    name: "Officer Henderson",
    title: "OFFICER HENDERSON",
    phases: ["entry", "setOne", "setTwo"],
    restlessness: 1,
    cards: ["npc.henderson.chat", "npc.henderson.bagcheck", "npc.henderson.tired"],
  },
  {
    id: "zara",
    name: "Zara",
    title: "ZARA",
    phases: ["lot", "entry"],
    restlessness: 0,
    cards: ["npc.zara.menu", "npc.zara.regular"],
  },
  {
    id: "deb",
    name: "Deb",
    title: "DEB",
    phases: ["lot", "setOne", "setTwo", "encore"],
    restlessness: 0,
    cards: ["npc.deb.advice", "npc.deb.setlist", "npc.deb.94"],
  },
  {
    id: "guy",
    name: "The Guy",
    title: "THE GUY",
    phases: ["lot", "setBreak", "setTwo"],
    restlessness: 1,
    cards: ["npc.guy.offer", "npc.guy.discount"],
  },
];

export const NPC_BY_ID = new Map(NPCS.map((n) => [n.id, n]));

export function npcsForPhase(phase: Phase): NpcDef[] {
  return NPCS.filter((n) => n.phases.includes(phase));
}
