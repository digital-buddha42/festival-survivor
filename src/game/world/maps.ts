import type { Phase } from "../types";
import { TILES } from "./tiles";

/**
 * Maps are string art. One character per tile, glyphs defined in `tiles.ts`.
 * This is deliberate: a map should be readable and editable in a diff without
 * counting commas in a number array.
 */

export const MAP_W = 24;
export const MAP_H = 15;
export const TILE = 16;

export interface WorldMap {
  name: string;
  rows: string[];
  /** Where the player appears on entering this map. Must be walkable. */
  spawn: { x: number; y: number };
}

const LOT: WorldMap = {
  name: "Shakedown",
  spawn: { x: 12, y: 12 },
  rows: [
    "########################",
    "#TT..,,,,....,,,,....TT#",
    "#T..KK..VV..==..KK....T#",
    "#...KK..VV..==..KK.....#",
    "#,,,........==........,#",
    "#..KK..P....==....P..KK#",
    "#..KK..P....==....P..KK#",
    "#,......A...==...A.....#",
    "#.......A...==...A....,#",
    "#..W.......,==,.......W#",
    "#,,.........==........,#",
    "#...M.M.....==.....M.M.#",
    "#...........==.........#",
    "#TT........===.......TT#",
    "########################",
  ],
};

const ENTRY: WorldMap = {
  name: "The Gates",
  spawn: { x: 12, y: 13 },
  rows: [
    "########################",
    "#|SSSSSSSSSSSSSSSSSSSS|#",
    "#......................#",
    "#..,,,,,,,,,,,,,,,,,,,.#",
    "#.,,,,,,,,,,,,,,,,,,,,.#",
    "#.,,##,,,,##,,,,##,,,,.#",
    "#.,,##,,,,##,,,,##,,,,.#",
    "#.,,,,,,,,,,,,,,,,,,,,.#",
    "####==#####==#####==####",
    "#....==.....==.....==..#",
    "#....==.....==.....==..#",
    "#P...==.....==.....==.W#",
    "#....==================#",
    "#..........,,,.........#",
    "########################",
  ],
};

const SHOW: WorldMap = {
  name: "The Floor",
  spawn: { x: 12, y: 12 },
  rows: [
    "########################",
    "#|SSSSSSSSSSSSSSSSSSSS|#",
    "#|SSSSSSSSSSSSSSSSSSSS|#",
    "#rrrrrrrrrrrrrrrrrrrrrr#",
    "#CCCCCCCCCCCCCCCCCCCCCC#",
    "#CCCCCCCCCCCCCCCCCCCCCC#",
    "#CCCCCCCCCCCCCCCCCCCCCC#",
    "#cccccccccccccccccccccc#",
    "#cccccccccccccccccccccc#",
    "#cccccccccccccccccccccc#",
    "#....,,,,,,,,,,,,,,....#",
    "#.W..======..======..P.#",
    "#.V..................M.#",
    "#......................#",
    "########################",
  ],
};

export const MAP_FOR_PHASE: Record<Phase, WorldMap> = {
  lot: LOT,
  entry: ENTRY,
  setOne: SHOW,
  setBreak: SHOW,
  setTwo: SHOW,
  encore: SHOW,
};

/**
 * Fails loudly at module load rather than rendering a corrupt world. A map
 * with a short row or an unknown glyph is an authoring typo, and silently
 * padding it would hide the mistake.
 */
function validate(map: WorldMap): void {
  if (map.rows.length !== MAP_H) {
    throw new Error(`Map "${map.name}" has ${map.rows.length} rows, expected ${MAP_H}`);
  }
  map.rows.forEach((row, y) => {
    if (row.length !== MAP_W) {
      throw new Error(
        `Map "${map.name}" row ${y} is ${row.length} wide, expected ${MAP_W}: "${row}"`
      );
    }
    for (const ch of row) {
      if (!TILES[ch]) throw new Error(`Map "${map.name}" row ${y} has unknown glyph "${ch}"`);
    }
  });
  const spawnTile = TILES[map.rows[map.spawn.y][map.spawn.x]];
  if (!spawnTile?.walk) {
    throw new Error(`Map "${map.name}" spawns the player inside a solid tile`);
  }
}

[LOT, ENTRY, SHOW].forEach(validate);
