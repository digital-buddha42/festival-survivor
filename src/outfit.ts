// Show outfits: three slots (head, top, feet). Each item has a style; every venue has a dress code,
// and each worn item that matches it adds a little Heady. Pure data, shared by App and the renderer.

export type Style = "hippie" | "rave" | "country" | "chill" | "dressy";
export type Slot = "head" | "top" | "feet";
export type Outfit = Record<Slot, string>;

export interface OutfitItem {
  id: string; slot: Slot; name: string; emoji: string; style?: Style; minRep: number; desc: string;
  /** How it looks on the sprite. */
  hat?: "bucket" | "beanie" | "headband" | "cowboy" | "flower"; hatColor?: string;
  shirt?: string | string[]; shoes?: string;
}

const TIEDYE = ["#ff4a4a", "#ffa522", "#ffe844", "#44d866", "#4a8cff", "#b04aff"];

export const OUTFIT_ITEMS: OutfitItem[] = [
  { id: "head-none", slot: "head", name: "Bare head", emoji: "🙂", minRep: 0, desc: "Your own look." },
  { id: "head-bucket", slot: "head", name: "Bucket hat", emoji: "👒", style: "chill", minRep: 0, desc: "Shade for the long set.", hat: "bucket" },
  { id: "head-crown", slot: "head", name: "Flower crown", emoji: "🌼", style: "hippie", minRep: 0, desc: "Daisies, mostly.", hat: "flower" },
  { id: "head-beret", slot: "head", name: "Black beret", emoji: "🎩", style: "dressy", minRep: 50, desc: "Looks like you read.", hat: "beanie", hatColor: "#26202e" },
  { id: "head-cowboy", slot: "head", name: "Cowboy hat", emoji: "🤠", style: "country", minRep: 50, desc: "Howdy.", hat: "cowboy" },
  { id: "head-glow", slot: "head", name: "Glow headband", emoji: "✨", style: "rave", minRep: 150, desc: "Visible from the stage.", hat: "headband" },
  { id: "top-none", slot: "top", name: "Your own shirt", emoji: "👕", minRep: 0, desc: "Whatever you woke up in." },
  { id: "top-hoodie", slot: "top", name: "Grey hoodie", emoji: "🧥", style: "chill", minRep: 0, desc: "Pockets for everything.", shirt: "#7a8494" },
  { id: "top-tiedye", slot: "top", name: "Tie-dye tee", emoji: "🌈", style: "hippie", minRep: 0, desc: "Hand dyed in a bucket.", shirt: TIEDYE },
  { id: "top-flannel", slot: "top", name: "Red flannel", emoji: "🪵", style: "country", minRep: 0, desc: "Sleeves rolled.", shirt: ["#c03030", "#c03030", "#7a1a1a"] },
  { id: "top-tank", slot: "top", name: "Neon tank", emoji: "💡", style: "rave", minRep: 50, desc: "Glows under the lights.", shirt: ["#40f0ff", "#ff40d0"] },
  { id: "top-buttonup", slot: "top", name: "Button-up", emoji: "👔", style: "dressy", minRep: 50, desc: "Ironed. By someone.", shirt: "#e8e8f2" },
  { id: "feet-none", slot: "feet", name: "Your own shoes", emoji: "👟", minRep: 0, desc: "Broken in." },
  { id: "feet-slides", slot: "feet", name: "Pool slides", emoji: "🩴", style: "chill", minRep: 0, desc: "Zero effort.", shoes: "#5a6a7a" },
  { id: "feet-sandals", slot: "feet", name: "Hemp sandals", emoji: "🌿", style: "hippie", minRep: 0, desc: "Toes out.", shoes: "#c89050" },
  { id: "feet-boots", slot: "feet", name: "Cowboy boots", emoji: "🥾", style: "country", minRep: 50, desc: "Stompers.", shoes: "#4a2a10" },
  { id: "feet-loafers", slot: "feet", name: "Loafers", emoji: "👞", style: "dressy", minRep: 50, desc: "Shiny. Risky in mud.", shoes: "#151515" },
  { id: "feet-sneakers", slot: "feet", name: "Light-up sneakers", emoji: "⚡", style: "rave", minRep: 150, desc: "Every step blinks.", shoes: "#f6f6f6" },
];

export const SLOTS: { id: Slot; label: string; emoji: string }[] = [
  { id: "head", label: "HEAD", emoji: "🎩" }, { id: "top", label: "TOP", emoji: "👕" }, { id: "feet", label: "FEET", emoji: "👟" },
];
export const STYLE_NAMES: Record<Style, string> = { hippie: "HIPPIE", rave: "RAVE", country: "COUNTRY", chill: "CHILL", dressy: "DRESSY" };
export const STYLE_EMOJI: Record<Style, string> = { hippie: "🌼", rave: "💡", country: "🤠", chill: "😎", dressy: "👔" };

/** What each venue's crowd is wearing. The tutorial bar and the afters have no dress code. */
export const DRESS_CODE: Record<string, Style> = {
  theater: "dressy", amphitheater: "country", smallFest: "chill", bonnaroo: "rave", dicks: "hippie", roskilde: "chill",
};
export const MATCH_BONUS = 0.06; // Heady multiplier per matching slot

export const NAKED: Outfit = { head: "head-none", top: "top-none", feet: "feet-none" };

export function itemById(id: string): OutfitItem | undefined { return OUTFIT_ITEMS.filter(i => i.id === id)[0]; }
export function itemsFor(slot: Slot): OutfitItem[] { return OUTFIT_ITEMS.filter(i => i.slot === slot); }

/** Make an unknown or locked outfit safe. */
export function cleanOutfit(o: unknown, rep: number): Outfit {
  const r: Outfit = { head: NAKED.head, top: NAKED.top, feet: NAKED.feet };
  if (o && typeof o === "object") {
    (["head", "top", "feet"] as Slot[]).forEach(s => {
      const it = itemById(String((o as Record<string, unknown>)[s]));
      if (it && it.slot === s && it.minRep <= rep) r[s] = it.id;
    });
  }
  return r;
}

export function matchCount(o: Outfit, venueKey: string | null | undefined): number {
  const code = venueKey ? DRESS_CODE[venueKey] : undefined;
  if (!code) return 0;
  let n = 0;
  (["head", "top", "feet"] as Slot[]).forEach(s => { const it = itemById(o[s]); if (it && it.style === code) n++; });
  return n;
}
export function outfitMult(o: Outfit, venueKey: string | null | undefined): number { return 1 + MATCH_BONUS * matchCount(o, venueKey); }
