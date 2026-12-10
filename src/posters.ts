// Posters: collectibles from the merch booth. Buy a band's poster (or a pricey signed print), carry it
// to another venue, and sell it where that band is playing tonight. Pure data and prices.

export const MAX_POSTERS = 8;
const GENERIC = ["Local opener", "Headliner", "Opening Act", "Main Event", "Opener", "Late-night", "The Regional"];
export interface Poster { band: string; from: string; signed: boolean; }

export const POSTER_PRICE = 12;
export const SIGNED_PRICE = 48;

export function posterId(p: Poster): string { return p.band + "|" + p.from + "|" + (p.signed ? "1" : "0"); }
export function parsePoster(id: string): Poster | null {
  const a = String(id).split("|");
  if (a.length !== 3 || !a[0] || !a[1]) return null;
  return { band: a[0], from: a[1], signed: a[2] === "1" };
}
export function cleanPosters(raw: unknown): string[] {
  const out: string[] = [];
  if (Array.isArray(raw)) raw.forEach(x => { const id = String(x); if (parsePoster(id) && out.length < MAX_POSTERS) out.push(id); });
  return out;
}
/** Bands a venue has real posters for (not "Opener" or "Headliner"). */
export function posterBands(bands: string[]): string[] { return bands.filter(b => GENERIC.indexOf(b) < 0); }
export function posterName(p: Poster): string { return p.band + (p.signed ? " signed print" : " poster"); }

/** What a collector pays here. Same-venue prints are everywhere; a band that's on tonight is the flip. */
export function sellOffer(p: Poster, here: string, hereBands: string[], step: number): { price: number; note: string } {
  const base = p.signed ? SIGNED_PRICE : POSTER_PRICE;
  let mult = 1, note = "Nobody is hunting for this one.";
  if (p.from === here) { mult = 0.5; note = "Everyone here already has one."; }
  else if (hereBands.indexOf(p.band) >= 0) { mult = 1.8; note = "They're on tonight. People want one."; }
  const mood = ((step % 7) - 3) * 0.04; // the booth's mood drifts a little
  return { price: Math.max(1, Math.round(base * mult * (1 + mood))), note };
}
