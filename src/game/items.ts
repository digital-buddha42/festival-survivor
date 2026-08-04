import type { Item } from "./types";

export const ITEMS: Record<string, Item> = {
  water: {
    id: "water",
    name: "Warm Water Bottle",
    emoji: "💧",
    risk: "clean",
    blurb: "Been in your bag since noon. Still counts.",
    use: { hydration: 30 },
  },
  nalgene: {
    id: "nalgene",
    name: "Nalgene",
    emoji: "🚰",
    risk: "clean",
    blurb: "Covered in stickers from shows you didn't go to.",
    use: { hydration: 45 },
  },
  granola: {
    id: "granola",
    name: "Crushed Granola Bar",
    emoji: "🍫",
    risk: "clean",
    blurb: "Structurally it is now a powder. Nutritionally, unchanged.",
    use: { energy: 22 },
  },
  burrito: {
    id: "burrito",
    name: "Lot Burrito",
    emoji: "🌯",
    risk: "clean",
    blurb: "Zara's. Foil-wrapped. Load-bearing.",
    use: { energy: 35, sanity: 8 },
  },
  earplugs: {
    id: "earplugs",
    name: "Earplugs",
    emoji: "🎧",
    risk: "clean",
    blurb: "Your future self is begging you.",
    use: { sanity: 18 },
  },
  poncho: {
    id: "poncho",
    name: "Emergency Poncho",
    emoji: "🧥",
    risk: "clean",
    blurb: "Dollar store. Dignity-adjacent.",
    use: { sanity: 12, vibe: 5 },
  },
  flask: {
    id: "flask",
    name: "Flask",
    emoji: "🥃",
    risk: "grey",
    blurb: "Shaped like a phone. Fools no one.",
    use: { vibe: 22, hydration: -12, sanity: -5 },
  },
  herbs: {
    id: "herbs",
    name: "Herbal Situation",
    emoji: "🌿",
    risk: "grey",
    blurb: "All natural. Obviously.",
    use: { vibe: 26, energy: 8, sanity: -8 },
  },
  caps: {
    id: "caps",
    name: "Little Guys",
    emoji: "🍄",
    risk: "hot",
    blurb: "For the journey. Non-refundable.",
    use: { vibe: 48, sanity: -22, energy: -10 },
  },
  powder: {
    id: "powder",
    name: "Unlabeled Baggie",
    emoji: "✨",
    risk: "hot",
    blurb: "The Guy called it 'pure vibes' and left immediately.",
    use: { vibe: 55, energy: 25, hydration: -25, sanity: -18 },
  },
};

export function itemById(id: string): Item | undefined {
  return ITEMS[id];
}
