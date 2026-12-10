// Badges: there is no single way to "win". Your career (saved and synced) tracks what you've done,
// and each badge has three tiers (bronze, silver, gold). Pure data, shared by App and the Badges screen.

export interface Career {
  /** Shows survived. */
  nights: number;
  /** Shows survived per venue key. */
  venues: Record<string, number>;
  /** Times you caught each band's set. */
  bands: Record<string, number>;
  /** Most cash you ever walked out of a show with. */
  peakCash: number;
  /** Shows with no strikes. */
  cleanNights: number;
  /** Flights taken to far venues. */
  flights: number;
  /** Trips taken to far venues (any kind). */
  trips: number;
  /** Full 3-night or 3-day runs finished. */
  runs: number;
}

export const emptyCareer = (): Career => ({ nights: 0, venues: {}, bands: {}, peakCash: 0, cleanNights: 0, flights: 0, trips: 0, runs: 0 });

const num = (v: unknown) => { const n = Number(v); return isFinite(n) && n > 0 ? Math.floor(n) : 0; };
function countMap(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (raw && typeof raw === "object") Object.keys(raw as object).slice(0, 200).forEach(k => { const n = num((raw as Record<string, unknown>)[k]); if (n) out[k.slice(0, 40)] = n; });
  return out;
}
export function cleanCareer(raw: unknown): Career {
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return { nights: num(d.nights), venues: countMap(d.venues), bands: countMap(d.bands), peakCash: num(d.peakCash), cleanNights: num(d.cleanNights), flights: num(d.flights), trips: num(d.trips), runs: num(d.runs) };
}
/** Two devices: keep the bigger of every counter. */
export function mergeCareer(a: unknown, b: unknown): Career {
  const x = cleanCareer(a), y = cleanCareer(b);
  const maps = (p: Record<string, number>, q: Record<string, number>) => { const o = { ...p }; Object.keys(q).forEach(k => { o[k] = Math.max(o[k] || 0, q[k]); }); return o; };
  return { nights: Math.max(x.nights, y.nights), venues: maps(x.venues, y.venues), bands: maps(x.bands, y.bands), peakCash: Math.max(x.peakCash, y.peakCash), cleanNights: Math.max(x.cleanNights, y.cleanNights), flights: Math.max(x.flights, y.flights), trips: Math.max(x.trips, y.trips), runs: Math.max(x.runs, y.runs) };
}

/** What a badge looks at: the career plus things you own right now. */
export interface BadgeCtx { career: Career; gear: number; posters: number; }

export interface Badge {
  id: string; emoji: string; name: string; desc: string;
  /** Value needed for bronze, silver and gold. */
  tiers: [number, number, number];
  value: (c: BadgeCtx) => number;
  /** Optional extra line, e.g. which band. */
  note?: (c: BadgeCtx) => string;
  unit: string;
}

const topBand = (c: Career): [string, number] => { let best: [string, number] = ["", 0]; Object.keys(c.bands).forEach(k => { if (c.bands[k] > best[1]) best = [k, c.bands[k]]; }); return best; };

export const BADGES: Badge[] = [
  { id: "road", emoji: "🧳", name: "ROAD WARRIOR", desc: "Survive shows in different venues.", tiers: [3, 5, 7], unit: "venues", value: c => Object.keys(c.career.venues).length },
  { id: "regular", emoji: "🎟️", name: "SHOW HOUND", desc: "Survive lots of shows.", tiers: [3, 10, 25], unit: "shows", value: c => c.career.nights },
  { id: "hustler", emoji: "💰", name: "HUSTLER", desc: "Walk out of a show with serious cash.", tiers: [150, 300, 600], unit: "$ peak", value: c => c.career.peakCash },
  { id: "vet", emoji: "🎸", name: "VET", desc: "See the same band again and again.", tiers: [3, 6, 12], unit: "times", value: c => topBand(c.career)[1], note: c => { const b = topBand(c.career); return b[1] ? `Most seen: ${b[0]}` : ""; } },
  { id: "dressed", emoji: "👗", name: "BEST DRESSED", desc: "Own a big wardrobe.", tiers: [10, 20, 30], unit: "pieces", value: c => c.gear },
  { id: "posters", emoji: "🖼️", name: "POSTER COLLECTOR", desc: "Hold a stack of posters at once.", tiers: [3, 5, 8], unit: "posters", value: c => c.posters },
  { id: "clean", emoji: "🧼", name: "CLEAN SHEET", desc: "Finish shows with zero strikes.", tiers: [3, 10, 25], unit: "shows", value: c => c.career.cleanNights },
  { id: "flyer", emoji: "✈️", name: "FREQUENT FLYER", desc: "Fly to far-off shows.", tiers: [2, 5, 10], unit: "flights", value: c => c.career.flights },
  { id: "finisher", emoji: "🏁", name: "RUN FINISHER", desc: "Finish whole 3-night or 3-day runs.", tiers: [1, 3, 5], unit: "runs", value: c => c.career.runs },
];

export const TIER_NAMES = ["", "BRONZE", "SILVER", "GOLD"];
export const TIER_COLORS = ["#444", "#cd7f32", "#c0c8d0", "#ffd84a"];

export interface BadgeView { badge: Badge; value: number; tier: number; next: number | null; note: string; }
export function badgeViews(ctx: BadgeCtx): BadgeView[] {
  return BADGES.map(b => {
    const value = b.value(ctx);
    const tier = b.tiers.filter(t => value >= t).length;
    return { badge: b, value, tier, next: tier < 3 ? b.tiers[tier] : null, note: b.note ? b.note(ctx) : "" };
  });
}
/** Badges whose tier went up between two moments. */
export function newTiers(before: BadgeCtx, after: BadgeCtx): { badge: Badge; tier: number }[] {
  const a = badgeViews(before), b = badgeViews(after);
  const out: { badge: Badge; tier: number }[] = [];
  b.forEach((v, i) => { if (v.tier > a[i].tier) out.push({ badge: v.badge, tier: v.tier }); });
  return out;
}
/** The one you're proudest of: highest tier, ties by how far past it you are. */
export function topBadge(ctx: BadgeCtx): BadgeView | null {
  const v = badgeViews(ctx).filter(x => x.tier > 0).sort((p, q) => q.tier - p.tier || (q.value / q.badge.tiers[q.tier - 1]) - (p.value / p.badge.tiers[p.tier - 1]));
  return v[0] || null;
}
