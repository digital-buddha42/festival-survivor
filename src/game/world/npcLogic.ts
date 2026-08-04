import { randomInt } from "../rng";
import type { Direction, NpcInstance, Phase, RunState } from "../types";
import { MAP_FOR_PHASE, MAP_H, MAP_W } from "./maps";
import { NPC_BY_ID, npcsForPhase, type NpcDef } from "./npcs";
import { isWalkable } from "./tiles";

const DELTA: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const ALL_DIRS: Direction[] = ["up", "down", "left", "right"];

/**
 * Places everyone who belongs on this phase's map, spread out and never on
 * top of the player's spawn.
 */
export function populateNpcs(phase: Phase, seed: number): { seed: number; npcs: NpcInstance[] } {
  const map = MAP_FOR_PHASE[phase];
  const taken = new Set([`${map.spawn.x},${map.spawn.y}`]);
  const npcs: NpcInstance[] = [];
  let s = seed;

  for (const def of npcsForPhase(phase)) {
    // Rejection-sample a free walkable tile; give up rather than loop forever
    // on a hypothetical map with no room.
    for (let attempt = 0; attempt < 60; attempt++) {
      const rx = randomInt(s, 1, MAP_W - 2);
      s = rx.seed;
      const ry = randomInt(s, 1, MAP_H - 2);
      s = ry.seed;
      const key = `${rx.value},${ry.value}`;
      if (taken.has(key) || !isWalkable(map.rows, rx.value, ry.value)) continue;
      taken.add(key);
      npcs.push({ id: def.id, x: rx.value, y: ry.value, facing: "down" });
      break;
    }
  }
  return { seed: s, npcs };
}

/**
 * One wander step. Most NPCs drift at random; Kyle steers toward the player,
 * because being found by Kyle is his whole characterisation.
 */
export function wanderNpcs(run: RunState): RunState {
  const map = MAP_FOR_PHASE[run.phase];
  const occupied = new Set(run.npcs.map((n) => `${n.x},${n.y}`));
  let seed = run.seed;

  const npcs = run.npcs.map((npc) => {
    const def = NPC_BY_ID.get(npc.id as NpcDef["id"]);
    if (!def || def.restlessness === 0) return npc;

    let dir: Direction;
    if (def.seeksPlayer) {
      const dx = run.pos.x - npc.x;
      const dy = run.pos.y - npc.y;
      // Close the larger gap first, with an occasional random step so he
      // doesn't track like a heat-seeking missile.
      const roll = randomInt(seed, 0, 3);
      seed = roll.seed;
      if (roll.value === 0) {
        const pick = randomInt(seed, 0, ALL_DIRS.length - 1);
        seed = pick.seed;
        dir = ALL_DIRS[pick.value];
      } else if (Math.abs(dx) > Math.abs(dy)) {
        dir = dx > 0 ? "right" : "left";
      } else if (dy !== 0) {
        dir = dy > 0 ? "down" : "up";
      } else {
        dir = dx > 0 ? "right" : "left";
      }
    } else {
      const pick = randomInt(seed, 0, ALL_DIRS.length - 1);
      seed = pick.seed;
      dir = ALL_DIRS[pick.value];
    }

    const d = DELTA[dir];
    const nx = npc.x + d.x;
    const ny = npc.y + d.y;
    const key = `${nx},${ny}`;
    // Never walk onto the player or another NPC — you can always talk to them.
    if (
      !isWalkable(map.rows, nx, ny) ||
      occupied.has(key) ||
      (nx === run.pos.x && ny === run.pos.y)
    ) {
      return { ...npc, facing: dir };
    }
    occupied.delete(`${npc.x},${npc.y}`);
    occupied.add(key);
    return { id: npc.id, x: nx, y: ny, facing: dir };
  });

  return { ...run, seed, npcs };
}

export function talkCooldownKey(id: string): string {
  return `npc:${id}`;
}

/** Seconds until this person is willing to talk again. 0 when ready. */
export function talkCooling(run: RunState, id: string): number {
  return run.cooldowns[talkCooldownKey(id)] ?? 0;
}

/** The NPC standing on the tile the player is facing, if any. */
export function facingNpc(run: RunState): { npc: NpcInstance; def: NpcDef } | null {
  const d = DELTA[run.facing];
  const x = run.pos.x + d.x;
  const y = run.pos.y + d.y;
  const npc = run.npcs.find((n) => n.x === x && n.y === y);
  if (!npc) return null;
  const def = NPC_BY_ID.get(npc.id as NpcDef["id"]);
  return def ? { npc, def } : null;
}

/**
 * Picks the conversation to open. Prefers something they haven't said yet this
 * run; once they're out of fresh material they repeat rather than going silent.
 */
export function pickConversation(
  run: RunState,
  def: NpcDef
): { seed: number; cardId: string } {
  const fresh = def.cards.filter((id) => !run.talkedAbout.includes(id));
  const pool = fresh.length > 0 ? fresh : def.cards;
  const { seed, value } = randomInt(run.seed, 0, pool.length - 1);
  return { seed, cardId: pool[value] };
}
