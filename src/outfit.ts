// Show outfits: head, top, feet and a trinket. Items are owned (starter gear per character, then vendors),
// not unlocked by rep. Only the fancy venue has a dress code (Heady); festivals have loose themes (vibe).
// Venue merch is custy at its own venue. Pure data, shared by App and the renderer.

export type Style = "hippie" | "rave" | "country" | "chill" | "dressy";
export type Slot = "head" | "top" | "feet" | "trinket";
export type Outfit = Record<Slot, string>;

export interface OutfitItem {
  id: string; slot: Slot; name: string; emoji: string; style?: Style; minRep: number; price: number; desc: string;
  /** Venue merch (its tee): custy to wear at that venue. */
  merch?: string;
  /** Band merch: real fans are heady. A little Heady anywhere, more when that band is on. */
  band?: string;
  /** How it looks on the sprite. */
  hat?: "bucket" | "beanie" | "headband" | "cowboy" | "flower"; hatColor?: string;
  shirt?: string | string[]; shoes?: string;
}

const TIEDYE = ["#ff4a4a", "#ffa522", "#ffe844", "#44d866", "#4a8cff", "#b04aff"];

export const OUTFIT_ITEMS: OutfitItem[] = [
  { id: "head-none", slot: "head", name: "Bare head", emoji: "🙂", minRep: 0, price: 0, desc: "Your own look." },
  { id: "head-bucket", slot: "head", name: "Bucket hat", emoji: "👒", style: "chill", minRep: 0, price: 14, desc: "Shade for the long set.", hat: "bucket" },
  { id: "head-crown", slot: "head", name: "Flower crown", emoji: "🌼", style: "hippie", minRep: 0, price: 12, desc: "Daisies, mostly.", hat: "flower" },
  { id: "head-beret", slot: "head", name: "Black beret", emoji: "🎩", style: "dressy", minRep: 0, price: 24, desc: "Looks like you read.", hat: "beanie", hatColor: "#26202e" },
  { id: "head-cowboy", slot: "head", name: "Cowboy hat", emoji: "🤠", style: "country", minRep: 0, price: 30, desc: "Howdy.", hat: "cowboy" },
  { id: "head-glow", slot: "head", name: "Glow headband", emoji: "✨", style: "rave", minRep: 0, price: 10, desc: "Visible from the stage.", hat: "headband" },
  { id: "head-beanie", slot: "head", name: "Wool beanie", emoji: "🧶", style: "chill", minRep: 0, price: 16, desc: "Warm at 2 AM.", hat: "beanie", hatColor: "#3a8a4a" },
  { id: "top-none", slot: "top", name: "Your own shirt", emoji: "👕", minRep: 0, price: 0, desc: "Whatever you woke up in." },
  { id: "top-hoodie", slot: "top", name: "Grey hoodie", emoji: "🧥", style: "chill", minRep: 0, price: 28, desc: "Pockets for everything.", shirt: "#7a8494" },
  { id: "top-tiedye", slot: "top", name: "Tie-dye tee", emoji: "🌈", style: "hippie", minRep: 0, price: 18, desc: "Hand dyed in a bucket.", shirt: TIEDYE },
  { id: "top-peasant", slot: "top", name: "Peasant blouse", emoji: "🌸", style: "hippie", minRep: 0, price: 20, desc: "Flowy. Breathes.", shirt: ["#9ad870", "#f0e070", "#f0a0c0"] },
  { id: "top-flannel", slot: "top", name: "Red flannel", emoji: "🪵", style: "country", minRep: 0, price: 22, desc: "Sleeves rolled.", shirt: ["#c03030", "#c03030", "#7a1a1a"] },
  { id: "top-tank", slot: "top", name: "Neon tank", emoji: "💡", style: "rave", minRep: 0, price: 16, desc: "Glows under the lights.", shirt: ["#40f0ff", "#ff40d0"] },
  { id: "top-buttonup", slot: "top", name: "Button-up", emoji: "👔", style: "dressy", minRep: 0, price: 34, desc: "Ironed. By someone.", shirt: "#e8e8f2" },
  { id: "feet-none", slot: "feet", name: "Your own shoes", emoji: "👟", minRep: 0, price: 0, desc: "Broken in." },
  { id: "feet-slides", slot: "feet", name: "Pool slides", emoji: "🩴", style: "chill", minRep: 0, price: 12, desc: "Zero effort.", shoes: "#5a6a7a" },
  { id: "feet-sandals", slot: "feet", name: "Hemp sandals", emoji: "🌿", style: "hippie", minRep: 0, price: 18, desc: "Toes out.", shoes: "#c89050" },
  { id: "feet-barefoot", slot: "feet", name: "Barefoot", emoji: "🦶", style: "hippie", minRep: 0, price: 0, desc: "Brave. Watch for glass.", shoes: "#f0c090" },
  { id: "feet-boots", slot: "feet", name: "Cowboy boots", emoji: "🥾", style: "country", minRep: 0, price: 36, desc: "Stompers.", shoes: "#4a2a10" },
  { id: "feet-loafers", slot: "feet", name: "Loafers", emoji: "👞", style: "dressy", minRep: 0, price: 30, desc: "Shiny. Risky in mud.", shoes: "#151515" },
  { id: "feet-sneakers", slot: "feet", name: "Light-up sneakers", emoji: "⚡", style: "rave", minRep: 0, price: 26, desc: "Every step blinks.", shoes: "#f6f6f6" },
  // Trinkets: no sprite change, but they count toward a theme and show off who you are.
  { id: "trk-none", slot: "trinket", name: "Nothing", emoji: "▫️", minRep: 0, price: 0, desc: "Travelling light." },
  { id: "trk-kandi", slot: "trinket", name: "Kandi bracelets", emoji: "📿", style: "rave", minRep: 0, price: 6, desc: "Up to the elbow." },
  { id: "trk-necklace", slot: "trinket", name: "Glow necklace", emoji: "🔆", style: "rave", minRep: 0, price: 5, desc: "Free with a drink, somewhere." },
  { id: "trk-hemp", slot: "trinket", name: "Hemp necklace", emoji: "🪢", style: "hippie", minRep: 0, price: 7, desc: "Knotted by a guy named Moon." },
  { id: "trk-bandana", slot: "trinket", name: "Bandana", emoji: "🧣", style: "country", minRep: 0, price: 6, desc: "Dust protection." },
  { id: "trk-shades", slot: "trinket", name: "Sunglasses", emoji: "🕶️", style: "chill", minRep: 0, price: 12, desc: "Mirrored. Mysterious." },
  { id: "trk-watch", slot: "trinket", name: "Pocket watch", emoji: "⌚", style: "dressy", minRep: 0, price: 22, desc: "You know exactly when it starts." },
  // Venue merch: a tee from each venue. Wearing it at its own venue is custy.
  { id: "tee-theater", slot: "top", name: "Tantamount tee", emoji: "🎭", merch: "theater", minRep: 0, price: 25, desc: "THE TANTAMOUNT. Est. a while ago.", shirt: "#7a2a4a" },
  { id: "tee-amphitheater", slot: "top", name: "Fiddlesticks tee", emoji: "🎻", merch: "amphitheater", minRep: 0, price: 25, desc: "FIDDLESTICKS GREEN. Lawn Seats Club.", shirt: "#2a6a3a" },
  { id: "tee-smallFest", slot: "top", name: "Low Sierra tee", emoji: "🏔️", merch: "smallFest", minRep: 0, price: 25, desc: "LOW SIERRA MUSIC FEST. Survivor, Day 1.", shirt: "#3a5a8a" },
  { id: "tee-bonnaroo", slot: "top", name: "Bananaroo tee", emoji: "🍌", merch: "bonnaroo", minRep: 0, price: 25, desc: "BANANAROO. Yes, a banana.", shirt: "#f0c030" },
  { id: "tee-dicks", slot: "top", name: "Rick's tee", emoji: "🎸", merch: "dicks", minRep: 0, price: 25, desc: "FYSH @ RICK'S. Night 1 of 3.", shirt: "#1a1a2a" },
  { id: "tee-roskilde", slot: "top", name: "Rockskilde tee", emoji: "🛡️", merch: "roskilde", minRep: 0, price: 25, desc: "ROCKSKILDE FESTIVAL. Mud edition.", shirt: "#5a3a2a" },
  // Band tees: sold at venues where the band plays.
  { id: "band-fysh", slot: "top", name: "Fysh tour tee", emoji: "🐟", band: "Fysh", minRep: 0, price: 30, desc: "Every city, every year. Fysh.", shirt: ["#2a5a8a", "#2a5a8a", "#f0f0f0"] },
  { id: "band-mo", slot: "top", name: "mo'. tee", emoji: "🌀", band: "mo'.", minRep: 0, price: 26, desc: "Just the punctuation.", shirt: "#8a3a6a" },
  { id: "band-mozz", slot: "top", name: "Mozzarella Stick tee", emoji: "🧀", band: "The Mozzarella Stick Situation", minRep: 0, price: 24, desc: "Dipping sauce not included.", shirt: "#e0a020" },
  { id: "band-panic", slot: "top", name: "Moderate Panic tee", emoji: "😰", band: "Moderate Panic", minRep: 0, price: 24, desc: "Keep calm-ish.", shirt: "#a03030" },
  { id: "band-sunburn", slot: "top", name: "DJ Sunburn tee", emoji: "🌞", band: "DJ Sunburn", minRep: 0, price: 24, desc: "SPF 0.", shirt: ["#ff7a30", "#ffcf40"] },
  { id: "band-disco", slot: "top", name: "Sweet Tea Disco tee", emoji: "🧋", band: "Sweet Tea Disco", minRep: 0, price: 24, desc: "Southern, sparkly, sticky.", shirt: ["#f0b040", "#8a4a20"] },
  { id: "band-radiohat", slot: "top", name: "Radiohat tee", emoji: "🎩", band: "Radiohat", minRep: 0, price: 28, desc: "Existential, with a brim.", shirt: "#2a2a30" },
];

export const SLOTS: { id: Slot; label: string; emoji: string }[] = [
  { id: "head", label: "HEAD", emoji: "🎩" }, { id: "top", label: "TOP", emoji: "👕" }, { id: "feet", label: "FEET", emoji: "👟" }, { id: "trinket", label: "TRINKET", emoji: "📿" },
];
export const STYLE_NAMES: Record<Style, string> = { hippie: "HIPPIE", rave: "RAVE", country: "COUNTRY", chill: "CHILL", dressy: "DRESSY" };
export const STYLE_EMOJI: Record<Style, string> = { hippie: "🌼", rave: "💡", country: "🤠", chill: "😎", dressy: "👔" };

/** Only the fancy venue has an actual dress code: dressy pieces add Heady there. */
export const DRESS_CODE: Record<string, Style> = { theater: "dressy" };
export const MATCH_BONUS = 0.06; // Heady multiplier per dressy piece at a fancy venue
/** Loose festival dress themes: no rules, but the crowd likes it. Each matching piece is a little vibe at the start, never Heady. */
export const DRESS_THEME: Record<string, { style: Style; name: string }> = {
  bonnaroo: { style: "rave", name: "Neon & bananas" },
  smallFest: { style: "hippie", name: "Mountain hippie" },
  roskilde: { style: "chill", name: "Mud-day comfy" },
  dicks: { style: "hippie", name: "Jam-band tie-dye" },
};
export const THEME_VIBE = 4;
export const MERCH_VIBE = -5; // custy: you bought the tee at the venue and wore it to the venue

/** What each character starts with (and owns). */
export const START_OUTFIT: Record<string, Outfit> = {
  dreads: { head: "head-none", top: "top-hoodie", feet: "feet-slides", trinket: "trk-none" },
  hippie: { head: "head-crown", top: "top-peasant", feet: "feet-barefoot", trinket: "trk-hemp" },
  raver: { head: "head-glow", top: "top-tank", feet: "feet-sneakers", trinket: "trk-kandi" },
  deadhead: { head: "head-none", top: "top-tiedye", feet: "feet-sandals", trinket: "trk-none" },
  cowboy: { head: "head-cowboy", top: "top-flannel", feet: "feet-boots", trinket: "trk-bandana" },
};

export const NAKED: Outfit = { head: "head-none", top: "top-none", feet: "feet-none", trinket: "trk-none" };
const SLOT_IDS: Slot[] = ["head", "top", "feet", "trinket"];

export function itemById(id: string): OutfitItem | undefined { return OUTFIT_ITEMS.filter(i => i.id === id)[0]; }
export function itemsFor(slot: Slot): OutfitItem[] { return OUTFIT_ITEMS.filter(i => i.slot === slot); }
export function startWardrobe(avatarId: string): string[] {
  const o = START_OUTFIT[avatarId] || NAKED;
  return SLOT_IDS.map(sl => o[sl]).filter(id => id.indexOf("-none") < 0);
}
/** The "nothing" item of each slot is always yours. */
export function owns(wardrobe: string[], id: string): boolean { return id.indexOf("-none") >= 0 || wardrobe.indexOf(id) >= 0; }
export function cleanWardrobe(w: unknown): string[] {
  const out: string[] = [];
  if (Array.isArray(w)) w.forEach(x => { const id = String(x); if (itemById(id) && out.indexOf(id) < 0 && id.indexOf("-none") < 0) out.push(id); });
  return out;
}
/** Make an unknown or not-owned outfit safe. */
export function cleanOutfit(o: unknown, wardrobe: string[]): Outfit {
  const r: Outfit = { head: NAKED.head, top: NAKED.top, feet: NAKED.feet, trinket: NAKED.trinket };
  if (o && typeof o === "object") {
    SLOT_IDS.forEach(sl => {
      const it = itemById(String((o as Record<string, unknown>)[sl]));
      if (it && it.slot === sl && owns(wardrobe, it.id)) r[sl] = it.id;
    });
  }
  return r;
}
function worn(o: Outfit) { return SLOT_IDS.map(sl => itemById(o[sl])).filter(Boolean) as OutfitItem[]; }

/** Dressy pieces at the fancy venue. */
export function matchCount(o: Outfit, venueKey: string | null | undefined): number {
  const code = venueKey ? DRESS_CODE[venueKey] : undefined;
  return code ? worn(o).filter(it => it.style === code).length : 0;
}
export const BAND_BONUS = 0.06;
/** Band merch you're wearing, if any. */
export function wornBand(o: Outfit): string | null { const it = worn(o).filter(i => i.band)[0]; return it ? (it.band as string) : null; }
/** Heady multiplier: dressy pieces at the fancy venue, plus band merch (more when that band is the set). */
export function outfitMult(o: Outfit, venueKey: string | null | undefined, setName?: string | null): number {
  const band = wornBand(o);
  let m = 1 + MATCH_BONUS * matchCount(o, venueKey);
  if (band) m += BAND_BONUS + (setName && setName.toLowerCase().indexOf(band.toLowerCase()) >= 0 ? BAND_BONUS : 0);
  return m;
}
/** Pieces that fit a festival's loose theme. */
export function themeCount(o: Outfit, venueKey: string | null | undefined): number {
  const t = venueKey ? DRESS_THEME[venueKey] : undefined;
  return t ? worn(o).filter(it => it.style === t.style).length : 0;
}
/** Wearing this venue's own merch at the venue. */
export function wearingMerch(o: Outfit, venueKey: string | null | undefined): boolean {
  return !!venueKey && worn(o).some(it => it.merch === venueKey);
}
