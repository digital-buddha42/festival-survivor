/**
 * Tile vocabulary for the overworld.
 *
 * Maps are authored as string art (see `maps.ts`), so every tile needs a
 * single-character glyph. Adding a tile means adding one entry here and
 * using its glyph in a map — no renderer or logic changes required beyond
 * a draw case in `render/atlas.ts`.
 */

export type Zone = "open" | "neutral" | "crowd" | "rail";

export type InteractionId = "water" | "vendor" | "porta" | "merch" | "camp";

export interface TileDef {
  id: string;
  /** Can the player stand on it? */
  walk: boolean;
  /** Ambient zone effect while standing here. Solid tiles never apply. */
  zone: Zone;
  /** Interaction offered when the player faces this tile from an adjacent cell. */
  interact?: InteractionId;
  /** Shown in the world when the player is adjacent and facing it. */
  label?: string;
}

export const TILES: Record<string, TileDef> = {
  ".": { id: "grass", walk: true, zone: "open" },
  ",": { id: "dirt", walk: true, zone: "open" },
  "=": { id: "path", walk: true, zone: "neutral" },
  "#": { id: "fence", walk: false, zone: "neutral" },
  T: { id: "tree", walk: false, zone: "neutral" },
  K: { id: "van", walk: false, zone: "neutral" },
  S: { id: "stage", walk: false, zone: "neutral" },
  "|": { id: "speaker", walk: false, zone: "neutral" },
  r: { id: "rail", walk: true, zone: "rail" },
  c: { id: "crowdLight", walk: true, zone: "crowd" },
  C: { id: "crowdDense", walk: true, zone: "crowd" },
  W: { id: "water", walk: false, zone: "neutral", interact: "water", label: "WATER STATION" },
  V: { id: "vendor", walk: false, zone: "neutral", interact: "vendor", label: "FOOD TRUCK" },
  P: { id: "porta", walk: false, zone: "neutral", interact: "porta", label: "PORTA-POTTY" },
  M: { id: "merch", walk: false, zone: "neutral", interact: "merch", label: "MERCH TENT" },
  A: { id: "camp", walk: false, zone: "neutral", interact: "camp", label: "YOUR CREW'S SPOT" },
};

export function tileAt(map: string[], x: number, y: number): TileDef | null {
  if (y < 0 || y >= map.length) return null;
  const row = map[y];
  if (x < 0 || x >= row.length) return null;
  return TILES[row[x]] ?? null;
}

export function isWalkable(map: string[], x: number, y: number): boolean {
  return tileAt(map, x, y)?.walk ?? false;
}
