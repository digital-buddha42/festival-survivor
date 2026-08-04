/**
 * Headless balance simulator.
 *
 * Runs the real engine — same reducer, same decks, same maps — against scripted
 * players, and reports survival rate and cause of death. Use it after touching
 * anything in `balance.ts` or adding a batch of cards.
 *
 *   npm run sim
 *   npm run sim -- 800        # runs per strategy
 *
 * What it does NOT tell you: whether the cards are funny. Only you can do that.
 */

import { PHASE_SECONDS, BLADDER } from "../src/game/balance";
import { activeCard, choiceEnabled, createRun, reduce } from "../src/game/engine";
import type { Direction, EndingCause, RunState } from "../src/game/types";
import { availableErrands } from "../src/game/setbreak/logic";
import { facingTarget, mapFor, zoneAt } from "../src/game/world/logic";
import { isWalkable, TILES, type InteractionId } from "../src/game/world/tiles";
import { MAP_H, MAP_W } from "../src/game/world/maps";

const TICK = 0.25;
const RUN_SECONDS = Object.values(PHASE_SECONDS).reduce((a, b) => a + b, 0);
const MAX_TICKS = Math.ceil(RUN_SECONDS / TICK) + 4000;

const DIRS: Array<{ dir: Direction; dx: number; dy: number }> = [
  { dir: "up", dx: 0, dy: -1 },
  { dir: "down", dx: 0, dy: 1 },
  { dir: "left", dx: -1, dy: 0 },
  { dir: "right", dx: 1, dy: 0 },
];

/**
 * Breadth-first search to the nearest cell from which `want` can be used.
 * Returns the first step to take, or null when unreachable.
 */
function stepToward(run: RunState, want: InteractionId): Direction | null {
  const rows = mapFor(run).rows;
  const start = `${run.pos.x},${run.pos.y}`;
  const queue: Array<{ x: number; y: number; first: Direction | null }> = [
    { x: run.pos.x, y: run.pos.y, first: null },
  ];
  const seen = new Set([start]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || nx >= MAP_W || ny < 0 || ny >= MAP_H) continue;

      // Standing at `cur` and facing an object is the goal, not walking onto it.
      const tile = TILES[rows[ny][nx]];
      if (tile?.interact === want) return cur.first ?? d.dir;

      const key = `${nx},${ny}`;
      if (seen.has(key) || !isWalkable(rows, nx, ny)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny, first: cur.first ?? d.dir });
    }
  }
  return null;
}

/** Nearest zone tile of a given kind, for "go stand at the rail" behaviour. */
function stepTowardZone(run: RunState, zone: "rail" | "crowd" | "open"): Direction | null {
  const rows = mapFor(run).rows;
  const queue: Array<{ x: number; y: number; first: Direction | null }> = [
    { x: run.pos.x, y: run.pos.y, first: null },
  ];
  const seen = new Set([`${run.pos.x},${run.pos.y}`]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || nx >= MAP_W || ny < 0 || ny >= MAP_H) continue;
      const key = `${nx},${ny}`;
      if (seen.has(key) || !isWalkable(rows, nx, ny)) continue;
      seen.add(key);
      const first = cur.first ?? d.dir;
      if (TILES[rows[ny][nx]]?.zone === zone) return first;
      queue.push({ x: nx, y: ny, first });
    }
  }
  return null;
}

interface Strategy {
  name: string;
  /** Which card choice to take. */
  pickChoice: (run: RunState, count: number) => number;
  /** What to do with the body this tick. */
  plan: (run: RunState) => { want?: InteractionId; zone?: "rail" | "crowd" | "open" };
  /** Which set break errand to run, or null to hold position. */
  breakErrand: (run: RunState, available: string[]) => string | null;
}

/** Shared break policy: deal with the bladder, then water, then hold. */
function sensibleBreak(run: RunState, available: string[]): string | null {
  if (run.bladder > BLADDER.awareAt && available.includes("porta")) return "porta";
  if (run.stats.hydration < 55 && available.includes("water")) return "water";
  return null;
}

const STRATEGIES: Strategy[] = [
  {
    name: "careful",
    pickChoice: () => 0,
    breakErrand: sensibleBreak,
    plan: (run) => {
      if (run.bladder > BLADDER.urgentAt) return { want: "porta" };
      if (run.stats.hydration < 45) return { want: "water" };
      if (run.stats.energy < 35 && run.stats.cash >= 9) return { want: "vendor" };
      if (run.stats.sanity < 35) return { zone: "open" };
      return { zone: "crowd" };
    },
  },
  {
    name: "rail rat",
    pickChoice: (_run, count) => count - 1,
    breakErrand: () => null,
    plan: (run) => {
      // Only ever leaves the rail when something is genuinely about to end them.
      if (run.bladder > BLADDER.criticalAt) return { want: "porta" };
      if (run.stats.hydration < 22) return { want: "water" };
      return { zone: "rail" };
    },
  },
  {
    name: "camps at water",
    pickChoice: () => 0,
    breakErrand: sensibleBreak,
    plan: (run) => {
      if (run.bladder > BLADDER.awareAt) return { want: "porta" };
      return { want: "water" };
    },
  },
  {
    name: "never pees",
    pickChoice: () => 0,
    breakErrand: (_run, available) => (available.includes("water") ? "water" : null),
    plan: (run) => {
      if (run.stats.hydration < 45) return { want: "water" };
      return { zone: "crowd" };
    },
  },
];

function simulate(
  strategy: Strategy,
  seed: number
): { cause: EndingCause; score: number; stalled: boolean } {
  let run = createRun(seed);
  let ticks = 0;

  while (run.status === "running" && ticks < MAX_TICKS) {
    ticks++;

    const card = activeCard(run);
    if (card) {
      const want = strategy.pickChoice(run, card.choices.length);
      let index = -1;
      for (let i = 0; i < card.choices.length; i++) {
        const probe = (want + i) % card.choices.length;
        if (choiceEnabled(run, card.choices[probe])) {
          index = probe;
          break;
        }
      }
      run = reduce(run, { type: "choose", index: index < 0 ? 0 : index });
      continue;
    }
    if (run.resolution) {
      run = reduce(run, { type: "dismiss" });
      continue;
    }
    if (run.break) {
      if (run.break.ended) {
        run = reduce(run, { type: "dismiss" });
        continue;
      }
      if (run.break.interruptionId) {
        run = reduce(run, { type: "breakChoice", index: 0 });
      } else if (!run.break.busy && run.break.banked === 0) {
        const errands = availableErrands(run);
        const wanted = strategy.breakErrand(run, errands.map((e) => e.id));
        if (wanted) run = reduce(run, { type: "startErrand", errandId: wanted });
        else run = reduce(run, { type: "holdPosition" });
      }
      // The break clock only advances on a tick, and `holdPosition` banks time
      // without ending the break — so this must run every iteration or the
      // simulation spins here forever.
      run = reduce(run, { type: "tick", dt: TICK });
      continue;
    }

    // Act on the body, then let time pass. Roughly two steps per second, which
    // is slower than a real player holding a key but not absurdly so.
    // Standing still is a real choice and the bot has to be able to make it.
    // An earlier version re-pathed every tick and jittered in place after
    // arriving, which burned step energy no human would ever spend.
    const goal = strategy.plan(run);
    if (goal.want) {
      const facing = facingTarget(run);
      if (facing && facing.id === goal.want) {
        // Arrived. Use it when ready, otherwise wait rather than pacing.
        if (facing.cooling <= 0) run = reduce(run, { type: "interact" });
      } else {
        const dir = stepToward(run, goal.want);
        if (dir) run = reduce(run, { type: "move", dir });
      }
    } else if (goal.zone && zoneAt(run) !== goal.zone) {
      const dir = stepTowardZone(run, goal.zone);
      if (dir) run = reduce(run, { type: "move", dir });
    }

    run = reduce(run, { type: "tick", dt: TICK });
  }

  if (run.status === "running") {
    // Hitting the ceiling means the harness is stuck, not that the player won.
    // Reporting it as a survival is exactly how this went unnoticed once.
    return { cause: "STALLED" as EndingCause, score: 0, stalled: true };
  }
  return { cause: run.ending?.cause ?? "survived", score: run.score, stalled: false };
}

function main() {
  const runs = Number(process.argv[2]) || 400;
  console.log(`\nFestival Survivor — ${runs} runs per strategy\n`);

  for (const strategy of STRATEGIES) {
    const causes = new Map<string, number>();
    let scoreTotal = 0;
    let stalls = 0;

    for (let i = 0; i < runs; i++) {
      const { cause, score, stalled } = simulate(strategy, 1000 + i * 7919);
      causes.set(cause, (causes.get(cause) ?? 0) + 1);
      scoreTotal += score;
      if (stalled) stalls++;
    }

    const survived = causes.get("survived") ?? 0;
    const pct = ((survived / runs) * 100).toFixed(1);
    const breakdown = [...causes.entries()]
      .filter(([c]) => c !== "survived")
      .sort((a, b) => b[1] - a[1])
      .map(([c, n]) => `${c} ${((n / runs) * 100).toFixed(0)}%`)
      .join("  ");

    console.log(`  ${strategy.name.padEnd(16)} survived ${pct.padStart(5)}%   avg score ${Math.round(scoreTotal / runs).toString().padStart(5)}`);
    console.log(`  ${"".padEnd(16)} ${breakdown}${stalls ? `   ⚠️  ${stalls} STALLED` : ""}\n`);
  }
}

main();
