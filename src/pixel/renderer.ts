// Pokémon-style pixel renderer. Everything is drawn at native 16px tiles, then scaled 3x with no smoothing.

import { Outfit, itemById } from "../outfit";

export type Dir = "right" | "left" | "down" | "up";
type Pose = Dir | "cheer";
type Cls = "down" | "up" | "side" | "cheer";

const T = { GRASS: 0, STAGE: 1, CROWD: 2, VENDOR: 3, WALL: 4, TENT: 5, WATER: 6, PATH: 7, PORTA: 8 };
const N = 16;
export const SCALE = 3;
export const VIEW_W = 15;
export const VIEW_H = 11;
export const CANVAS_W = VIEW_W * N * SCALE;
export const CANVAS_H = VIEW_H * N * SCALE;
// Phones get a Game Boy shaped 10x9 tile view so the canvas shrinks less and stays readable.
export const MOBILE_CANVAS_W = 10 * N * SCALE;
export const MOBILE_CANVAS_H = 9 * N * SCALE;
const BEAT = 28;

export interface RenderPhase { name: string; headyMult: number; isHeadliner?: boolean; sub?: string; /** Replaces the corner label, e.g. "♪ MO'. · MAIN STAGE". */ label?: string; }
/** What one stage is doing right now, at festivals where every stage runs its own schedule. */
export interface StageShow { phase: RenderPhase | null; progress: number; name: string; }
/** A door or signpost you bump into on the afters map, with a neon label. */
export interface RenderSpot { x: number; y: number; kind: "door" | "sign" | "fire" | "smoke"; label: string; color: string; }
export interface RenderData {
  venueKey: string | null;
  map: number[][] | null;
  playerPos: { x: number; y: number };
  guards: { id: number; x: number; y: number; dir: Dir }[];
  wooks: { id: number; x: number; y: number }[];
  dealers: { id: number; x: number; y: number }[];
  avatarId: string;
  outfit?: Outfit;
  coneSet: Set<string>;
  phase: RenderPhase | null;
  phaseProgress: number;
  messages: string[];
  messageSeq: number;
  paused: boolean;
  targets: { x: number; y: number }[];
  mentor: { x: number; y: number } | null;
  bubbles: { id: number; x: number; y: number; text: string }[];
  /** Title-screen backdrop: no HUD, no message box. */
  attract?: boolean;
  playerDancing?: boolean;
  spots?: RenderSpot[];
  /** Replaces the phase label in the corner, e.g. "2:41 AM". */
  clock?: string;
  /** 0 = deep night, 1 = full sunrise. */
  dawn?: number;
  /** What to press to continue a message, e.g. "SPACE" or "TAP A". */
  nextHint?: string;
  /** Per-stage shows, indexed like stageRegions(map). Without it every stage follows `phase`. */
  stages?: StageShow[];
  /** What the player has taken, each 0 (sober) to 1 (peak): changes how the screen looks. */
  fx?: TripFx;
  /** Small passive notes (found cash, bought a water) that never stop the player. */
  toasts?: string[];
  /** The heady zone: strength 0-1 per tile (0 = outside), and whether the player is standing in it. */
  zone?: { grid: number[][]; inZone: boolean };
}
export interface TripFx { drunk: number; chill: number; trip: number; roll: number; }

interface Actor { x: number; y: number; dir: Dir; walk: number; moving: boolean; }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; }
export interface AnimState {
  frame: number;
  lastDir: Dir;
  cam: { x: number; y: number };
  venueKey: string | null;
  actors: Record<string, Actor>;
  particles: Particle[];
  msgText: string | null;
  msgStart: number;
  msgQueue: string[];
  msgSeq: number;
  bubbleSeen: Record<number, number>;
  bannerPhase: string | null;
  bannerStart: number;
}

export function createAnim(): AnimState {
  return { frame: 0, lastDir: "down", cam: { x: 0, y: 0 }, venueKey: null, actors: {}, particles: [], msgText: null, msgStart: 0, msgQueue: [], msgSeq: 0, bubbleSeen: {}, bannerPhase: null, bannerStart: -999 };
}

// ─── helpers ────────────────────────────────────────────────

function hash(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function mk(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d") as CanvasRenderingContext2D];
}

function px(g: CanvasRenderingContext2D, c: string, x: number, y: number, w = 1, h = 1) {
  g.fillStyle = c; g.fillRect(x, y, w, h);
}

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`;
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

type PalVal = string | string[];

function paint(g: CanvasRenderingContext2D, rows: string[], pal: Record<string, PalVal>, mirror: boolean) {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row.charAt(x);
      if (ch === "." || ch === "_") continue;
      const v = pal[ch];
      if (!v) continue;
      g.fillStyle = typeof v === "string" ? v : v[(x + y) % v.length];
      g.fillRect(mirror ? row.length - 1 - x : x, y, 1, 1);
    }
  }
}

function patch(base: string[], p: Record<number, string>): string[] {
  return base.map((row, i) => {
    const q = p[i];
    if (!q) return row;
    let out = "";
    for (let k = 0; k < row.length; k++) {
      const c = q.charAt(k);
      out += c === "_" || c === "" ? row.charAt(k) : c;
    }
    return out;
  });
}

// ─── character templates (16x16) ────────────────────────────
// O outline, H hair, S skin, E eye, C shirt, P pants, F shoes

const LEGS = ["...OOPPPPPPOO...", "....OPPOOPPO....", "....OFFOOFFO....", "....OOOOOOOO...."];
const LEGS_STEP = ["...OOPPPPPPOO...", "....OPPOOPPO....", "....OPPOOFFO....", "....OFFO.OOO...."];

const DOWN = [
  "................",
  ".....OOOOOO.....",
  "....OHHHHHHO....",
  "...OHHHHHHHHO...",
  "...OHHHHHHHHO...",
  "...OHSSSSSSHO...",
  "...OSSESSESSO...",
  "...OSSESSESSO...",
  "....OSSSSSSO....",
  "...OCCCCCCCCO...",
  "..OSOCCCCCCOSO..",
  "..OSOCCCCCCOSO..",
].concat(LEGS);
const DOWN_STEP = DOWN.slice(0, 12).concat(LEGS_STEP);

const UP = patch(DOWN, {
  5: "...OHHHHHHHHO...",
  6: "...OHHHHHHHHO...",
  7: "...OHHHHHHHHO...",
  8: "....OHHHHHHO....",
});
const UP_STEP = UP.slice(0, 12).concat(LEGS_STEP);

const SIDE = [
  "................",
  ".....OOOOOO.....",
  "....OHHHHHHO....",
  "...OHHHHHHHHO...",
  "...OHHHHHHHHO...",
  "...OSSHHHHHHO...",
  "...OSESSHHHHO...",
  "...OSESSSHHHO...",
  "....OSSSSSSO....",
  "....OCCCCCCO....",
  "....OCCCCCCO....",
  "....OCSSCCCO....",
  "....OPPPPPPO....",
  "....OPPOOPPO....",
  "....OFFOOFFO....",
  "....OOOOOOOO....",
];
const SIDE_STEP = SIDE.slice(0, 13).concat([
  "...OPPO..OPPO...",
  "..OFFO....OFFO..",
  "..OOOO....OOOO..",
]);

const CHEER = [
  "................",
  ".OO..OOOOOO..OO.",
  ".OSOOHHHHHHOOSO.",
  ".OSOHHHHHHHHOSO.",
  ".OCOHHHHHHHHOCO.",
  ".OCOHHHHHHHHOCO.",
  ".OCOHHHHHHHHOCO.",
  ".OCOHHHHHHHHOCO.",
  ".OCOOHHHHHHOOCO.",
  "..OOCCCCCCCCOO..",
  "...OCCCCCCCCO...",
  "...OCCCCCCCCO...",
].concat(LEGS);

const COWBOY: Record<number, string> = {
  0: ".....OOOOOO.....",
  1: "....OKKKKKKO....",
  2: "....OkkkkkkO....",
  3: ".OKKKKKKKKKKKKO.",
  4: "..OOOOOOOOOOOO..",
};
const CAP_DOWN: Record<number, string> = {
  2: "....ONNNNNNO....",
  3: "...ONNNYYNNNO...",
  4: "..ONNNNNNNNNNO..",
};
const CAP_UP: Record<number, string> = {
  2: "....ONNNNNNO....",
  3: "...ONNNNNNNNO...",
  4: "...ONNNNNNNNO...",
};
const CAP_SIDE: Record<number, string> = {
  2: "....ONNNNNNO....",
  3: "...ONNNNNNNNO...",
  4: ".ONNNNNNNNNNO...",
};

const TEMPLATES: Record<string, string[]> = { DOWN, DOWN_STEP, UP, UP_STEP, SIDE, SIDE_STEP, CHEER };
const PATCHES: Record<string, Record<number, string>> = { COWBOY, CAP_DOWN, CAP_UP, CAP_SIDE };

export function validateTemplates(): string[] {
  const bad: string[] = [];
  Object.keys(TEMPLATES).forEach(k => {
    const t = TEMPLATES[k];
    if (t.length !== 16) bad.push(`${k} has ${t.length} rows`);
    t.forEach((r, i) => { if (r.length !== 16) bad.push(`${k}[${i}] is ${r.length} wide`); });
  });
  Object.keys(PATCHES).forEach(k => {
    const p = PATCHES[k];
    Object.keys(p).forEach(i => { if (p[+i].length !== 16) bad.push(`${k}[${i}] is ${p[+i].length} wide`); });
  });
  return bad;
}

interface Look {
  hair: string; skin: string; shirt: PalVal; pants: string; shoes: string;
  eye?: string; hat?: "cowboy" | "cap" | "flower" | "bucket" | "beanie" | "headband"; hatColor?: string; dreads?: boolean; beard?: boolean; stripe?: boolean;
}

const OUT = "#181020";
const TIEDYE = ["#ff4a4a", "#ffa522", "#ffe844", "#44d866", "#4a8cff", "#b04aff"];

function applyLook(rows: string[], look: Look, cls: Cls): string[] {
  let r = rows;
  if (cls !== "cheer") {
    if (look.hat === "cowboy") r = patch(r, COWBOY);
    if (look.hat === "cap") r = patch(r, cls === "down" ? CAP_DOWN : cls === "up" ? CAP_UP : CAP_SIDE);
    if (look.hat === "flower") r = patch(r, { 2: "_____R__Y__R____" });
    if (look.hat === "bucket") r = patch(r, { 1: "....OWWWWWWO....", 2: "...OWWWWWWWWO...", 3: "..OWWWWWWWWWWO..", 4: "..OOOOOOOOOOOO.." });
    if (look.hat === "beanie") r = patch(r, { 1: "....OOLLLLOO....", 2: "...OLLLLLLLLO...", 3: "...OLLLLLLLLO...", 4: "...OOOOOOOOOO..." });
    if (look.hat === "headband") r = patch(r, { 3: "...OGMGMGMGMO..." });
    if (look.dreads) {
      const d = cls === "side" ? "_____________D__" : "__D__________D__";
      r = patch(r, { 5: d, 6: d, 7: d, 8: d, 9: d });
    }
    if (look.beard && cls !== "up") {
      r = patch(r, cls === "side" ? { 8: "_____BBBB_______" } : { 8: "_____BBBBBB_____", 9: "______BBBB______" });
    }
  }
  if (look.stripe) {
    const row = cls === "side" ? 9 : cls === "cheer" ? 10 : 9;
    r = patch(r, { [row]: cls === "side" ? "_____YYYYYY_____" : "____YYYYYYYY____" });
  }
  return r;
}

const lookKeys = new WeakMap<Look, string>();
function lk(look: Look): string {
  let k = lookKeys.get(look);
  if (!k) { k = JSON.stringify(look); lookKeys.set(look, k); }
  return k;
}

const spriteCache: Record<string, HTMLCanvasElement> = {};

function sprite(look: Look, pose: Pose, frame: number): HTMLCanvasElement {
  const step = frame % 2 === 1;
  const key = lk(look) + "|" + pose + "|" + (step ? (frame === 3 ? "b" : "a") : "0");
  const hit = spriteCache[key];
  if (hit) return hit;
  let rows: string[];
  let cls: Cls;
  if (pose === "down") { rows = step ? DOWN_STEP : DOWN; cls = "down"; }
  else if (pose === "up") { rows = step ? UP_STEP : UP; cls = "up"; }
  else if (pose === "cheer") { rows = CHEER; cls = "cheer"; }
  else { rows = step ? SIDE_STEP : SIDE; cls = "side"; }
  rows = applyLook(rows, look, cls);
  const mirror = pose === "right" || (frame === 3 && (pose === "down" || pose === "up"));
  const pal: Record<string, PalVal> = {
    O: OUT, E: look.eye || OUT, H: look.hair, S: look.skin, C: look.shirt, P: look.pants, F: look.shoes,
    K: "#9a6a34", k: "#4a2a10", W: "#e8dcb0", L: look.hatColor || "#3a8a4a", G: "#40f0ff", M: "#ff40d0", N: "#1c2248", Y: "#f0c020", R: "#ff5a7a",
    D: shade(look.hair, 0.7), B: shade(look.hair, 0.85),
  };
  const [c, g] = mk(N, N);
  paint(g, rows, pal, mirror);
  spriteCache[key] = c;
  return c;
}

const AVATAR_LOOKS: Record<string, Look> = {
  dreads: { hair: "#6a4a20", skin: "#e8b080", shirt: "#e07020", pants: "#3a4a7a", shoes: "#302018", dreads: true },
  hippie: { hair: "#c89040", skin: "#f0c090", shirt: ["#9ad870", "#f0e070", "#f0a0c0"], pants: "#8a6a4a", shoes: "#5a3a1a", hat: "flower" },
  raver: { hair: "#ff40c0", skin: "#f0c090", shirt: ["#40f0ff", "#ff40d0"], pants: "#202030", shoes: "#f0f0f0" },
  deadhead: { hair: "#3a2a20", skin: "#d8a070", shirt: TIEDYE, pants: "#4a5a8a", shoes: "#302018" },
  cowboy: { hair: "#5a3a1a", skin: "#e8b080", shirt: ["#c03030", "#c03030", "#7a1a1a"], pants: "#3a4a7a", shoes: "#4a2a10", hat: "cowboy" },
};
const GUARD_LOOK: Look = { hair: "#2a2020", skin: "#d8a070", shirt: "#22263a", pants: "#202030", shoes: "#101010", hat: "cap", stripe: true };
const WOOK_LOOK: Look = { hair: "#7a5a2a", skin: "#d8c8a0", shirt: ["#8a6a3a", "#6a7a3a", "#9a4a2a"], pants: "#5a4a30", shoes: "#3a2a1a", dreads: true, beard: true };
const MENTOR_LOOK: Look = { hair: "#d0d0d0", skin: "#e0a878", shirt: ["#c87a5a", "#d8b45a", "#7aa86a", "#6a8ab8"], pants: "#4a5a8a", shoes: "#3a2a1a", beard: true };
const DEALER_LOOK: Look ={ hair: "#3b1b5c", skin: "#5a4050", eye: "#e090ff", shirt: "#2a1440", pants: "#1a1020", shoes: "#101010" };

const BAND_HEAD = {
  singer: { hair: "#f0e8d0", skin: "#f0c8a0", shirt: "#f8f8f8", pants: "#202028", shoes: "#101010" } as Look,
  guitar: { hair: "#2a1a10", skin: "#e0a878", shirt: "#3a60d0", pants: "#3a4a7a", shoes: "#101010", dreads: true } as Look,
  bass: { hair: "#c04020", skin: "#f0c8a0", shirt: "#202020", pants: "#202028", shoes: "#101010", beard: true } as Look,
  drums: { hair: "#f0d060", skin: "#e0a878", shirt: "#c02030", pants: "#202028", shoes: "#101010" } as Look,
};
const BAND_OPEN = {
  singer: { hair: "#1a1a1a", skin: "#c08050", shirt: "#40a060", pants: "#3a3a40", shoes: "#101010" } as Look,
  guitar: { hair: "#a07040", skin: "#f0c8a0", shirt: "#d07030", pants: "#3a4a7a", shoes: "#101010", hat: "cowboy" } as Look,
};

/** A cached 16x16 character sprite, for scenes outside the main map. */
/** The avatar's look with an outfit worn over it (cached so sprites stay cached). */
const outfitLooks: Record<string, Look> = {};
function wornLook(avatarId: string, outfit?: Outfit): Look {
  const base = AVATAR_LOOKS[avatarId] || AVATAR_LOOKS.dreads;
  if (!outfit) return base;
  const key = avatarId + "|" + outfit.head + "|" + outfit.top + "|" + outfit.feet;
  const hit = outfitLooks[key];
  if (hit) return hit;
  const h = itemById(outfit.head), t = itemById(outfit.top), f = itemById(outfit.feet);
  const look: Look = { ...base };
  if (h && h.hat) { look.hat = h.hat; look.hatColor = h.hatColor; }
  if (t && t.shirt) look.shirt = t.shirt;
  if (f && f.shoes) look.shoes = f.shoes;
  outfitLooks[key] = look;
  return look;
}
export function outfitSprite(avatarId: string, outfit: Outfit, pose: Dir | "cheer", frame: number): HTMLCanvasElement {
  return sprite(wornLook(avatarId, outfit), pose, frame);
}

export function characterSprite(kind: "avatar" | "fan", id: string | number, pose: Dir | "cheer", frame: number): HTMLCanvasElement {
  const look = kind === "avatar" ? (AVATAR_LOOKS[String(id)] || AVATAR_LOOKS.dreads) : fanLooks[Math.abs(Number(id)) % fanLooks.length];
  return sprite(look, pose, frame);
}

const FAN_HAIR =["#2a1a10", "#5a3a1a", "#c89040", "#e0c060", "#1a1a1a", "#a04020", "#f060c0", "#60a0ff"];
const FAN_SKIN = ["#f0c8a0", "#e0a878", "#c08050", "#8a5a34", "#f8d8b8"];
const FAN_SHIRT: PalVal[] = ["#e04848", "#3878d8", "#48b048", "#f0c030", "#f8f8f8", "#202020", "#a040c0", TIEDYE, ["#ff40d0", "#40f0ff"], "#f08030", TIEDYE];
const FAN_PANTS = ["#3a4a7a", "#2a2a30", "#6a5030", "#4a6a8a"];
const fanLooks: Look[] = [];
for (let i = 0; i < 40; i++) {
  const p = (s: number, n: number) => Math.floor(hash(i, s, 7) * n);
  const extra = hash(i, 9, 7);
  fanLooks.push({
    hair: FAN_HAIR[p(1, FAN_HAIR.length)], skin: FAN_SKIN[p(2, FAN_SKIN.length)],
    shirt: FAN_SHIRT[p(3, FAN_SHIRT.length)], pants: FAN_PANTS[p(4, FAN_PANTS.length)], shoes: "#2a2020",
    dreads: extra > 0.82, hat: extra < 0.08 ? "cowboy" : extra < 0.16 ? "flower" : undefined,
  });
}

// ─── tiles ──────────────────────────────────────────────────

type Theme = "bar" | "theater" | "field" | "mud" | "street";
function themeFor(key: string | null): Theme {
  if (key === "dicksAfters") return "street";
  if (key === "roskildeAfters") return "mud";
  if (key === "diveBar") return "bar";
  if (key === "theater") return "theater";
  if (key === "roskilde") return "mud";
  return "field";
}
const indoor = (t: Theme) => t === "bar" || t === "theater";

function wood(g: CanvasRenderingContext2D, base: string, v: number) {
  const seam = shade(base, 0.84), hi = shade(base, 1.08);
  px(g, base, 0, 0, 16, 16);
  for (let r = 0; r < 4; r++) {
    const y = r * 4;
    px(g, hi, 0, y, 16, 1);
    px(g, seam, 0, y + 3, 16, 1);
    if ((r + v) % 3 === 0) px(g, seam, (v * 5 + r * 7) % 16, y, 1, 3);
  }
  px(g, shade(base, 0.92), (v * 7) % 14, 1 + (v % 3) * 4, 3, 1);
}

function grass(g: CanvasRenderingContext2D, base: string, dark: string, v: number, mud: boolean) {
  px(g, base, 0, 0, 16, 16);
  const pts = [[1 + v * 2, 3], [9 - v, 9 + (v % 2) * 3], [12, (v * 5) % 11 + 1]];
  for (const p of pts) { px(g, dark, p[0], p[1] + 1); px(g, dark, p[0] + 1, p[1]); px(g, dark, p[0] + 2, p[1] + 1); }
  if (mud && v >= 2) { px(g, "#6a5232", 3, 10, 6, 3); px(g, "#6a5232", 4, 9, 4, 1); px(g, "#82663e", 5, 10, 2, 1); }
  else if (v === 3) { px(g, "#f8f8f8", 12, 3); px(g, "#f8f8f8", 11, 4); px(g, "#f8f8f8", 13, 4); px(g, "#f8f8f8", 12, 5); px(g, "#f05050", 12, 4); }
}

function specks(g: CanvasRenderingContext2D, base: string, a: string, b: string, v: number) {
  px(g, base, 0, 0, 16, 16);
  for (let i = 0; i < 7; i++) px(g, i % 2 ? a : b, Math.floor(hash(i, v, 3) * 15), Math.floor(hash(v, i, 4) * 15));
}

function floorTile(g: CanvasRenderingContext2D, th: Theme, v: number) {
  if (th === "bar") { wood(g, "#8c6440", v); if (v === 3) px(g, "#6a4628", 9, 9, 3, 2); }
  else if (th === "theater") { px(g, "#4a2446", 0, 0, 16, 16); for (let y = 0; y < 16; y += 4) for (let x = (y / 4) % 2 * 2; x < 16; x += 4) px(g, "#62345c", x, y, 2, 2); }
  else if (th === "mud") grass(g, "#74a64e", "#507a36", v, true);
  else if (th === "street") {
    specks(g, "#4a4852", "#3e3c46", "#58566a", v);
    if (v === 3) { px(g, "#d8b840", 6, 7, 5, 1); }
    if (v === 1) { px(g, "#3a3842", 2, 11, 4, 2); px(g, "#33313b", 3, 12, 2, 1); }
  }
  else grass(g, "#7cc45c", "#4e9a3c", v, false);
}

function crowdTile(g: CanvasRenderingContext2D, th: Theme, v: number) {
  if (th === "bar") wood(g, "#7a5636", v);
  else if (th === "theater") {
    floorTile(g, th, v);
    px(g, "#b0283a", 3, 5, 10, 1); px(g, "#b0283a", 2, 6, 12, 4); px(g, "#d04454", 3, 6, 10, 1);
    px(g, "#8a1e2c", 2, 10, 12, 3); px(g, "#3a1820", 1, 7, 1, 6); px(g, "#3a1820", 14, 7, 1, 6);
  }
  else if (th === "mud") specks(g, "#6e5c38", "#5a4a2c", "#86704a", v);
  else if (th === "street") { for (let y = 0; y < 16; y += 8) for (let x = 0; x < 16; x += 8) px(g, ((x + y) / 8) % 2 ? "#2a2036" : "#3a2c4a", x, y, 8, 8); px(g, "#4a3a5a", (v * 5) % 14, 3, 2, 1); }
  else { grass(g, "#6aa84e", "#4a8a38", v, false); px(g, "#9c8a56", 4, 12, 3, 1); px(g, "#9c8a56", 11, 5, 2, 1); }
}

function pathTile(g: CanvasRenderingContext2D, th: Theme, v: number) {
  if (th === "bar") { for (let y = 0; y < 16; y += 8) for (let x = 0; x < 16; x += 8) px(g, ((x + y) / 8) % 2 ? "#38343c" : "#e8e4d8", x, y, 8, 8); }
  else if (th === "theater") { px(g, "#b0283a", 0, 0, 16, 16); px(g, "#c84050", 7, 3, 2, 2); px(g, "#c84050", 3, 11, 2, 2); px(g, "#c84050", 11, 11, 2, 2); }
  else if (th === "mud") specks(g, "#8a6a42", "#6a4e2e", "#a0805a", v);
  else if (th === "street") {
    px(g, "#8a8894", 0, 0, 16, 16);
    px(g, "#6e6c78", 0, 7, 16, 1); px(g, "#6e6c78", 7, 0, 1, 7); px(g, "#6e6c78", 15, 8, 1, 8);
    px(g, "#a2a0ac", 1, 1, 5, 1); px(g, "#a2a0ac", 9, 9, 5, 1);
    if (v === 2) px(g, "#5e5c68", 11, 3, 2, 2);
  }
  else specks(g, "#e4c890", "#c8a466", "#f2e0b0", v);
}

const TREE = [
  "....OOOOOOOO....",
  "..OOGGGGLLGGOO..",
  ".OGGGGGLLLGGGGO.",
  ".OGGGGGGLGGGGGO.",
  "OGGDGGGGGGGGDGGO",
  "OGDDGGGGGGGDDGGO",
  "OGGGGGLGGGGGGGGO",
  "OGGGGLLLGGGGGDGO",
  ".OGDGGLGGGGGDDO.",
  ".OGDDGGGGGGGGGO.",
  "..OOGGGGGGGGOO..",
  "....OOTTTTOO....",
  "......OTTO......",
  "......OTTO......",
  ".....OTTTTO.....",
  "................",
];
TEMPLATES.TREE = TREE;

function wallTile(g: CanvasRenderingContext2D, th: Theme, v: number) {
  if (th === "bar") {
    px(g, "#a04838", 0, 0, 16, 16);
    for (let r = 0; r < 4; r++) {
      const y = r * 4;
      px(g, "#5e2a20", 0, y + 3, 16, 1);
      for (let x = r % 2 ? 0 : 4; x < 16; x += 8) px(g, "#5e2a20", x, y, 1, 3);
      px(g, "#bc5c48", (r * 5 + 2) % 12, y, 3, 1);
    }
  } else if (th === "theater") {
    px(g, "#5a2a20", 0, 0, 16, 16);
    for (let x = 1; x < 16; x += 4) px(g, "#3e1a14", x, 0, 1, 16);
    px(g, "#c8a040", 0, 5, 16, 1); px(g, "#8a6a28", 0, 6, 16, 1);
  } else if (th === "street") {
    px(g, "#3a3048", 0, 0, 16, 16);
    px(g, "#2a2236", 0, 15, 16, 1); px(g, "#463a56", 0, 0, 16, 1);
    for (let i = 0; i < 2; i++) {
      const lit = hash(v, i, 21) > 0.45;
      const wx = 2 + i * 7, wy = 4;
      px(g, "#1a1424", wx - 1, wy - 1, 6, 8);
      px(g, lit ? (hash(i, v, 22) > 0.5 ? "#f8d870" : "#f0a860") : "#22283a", wx, wy, 4, 6);
      if (lit) px(g, "#fff0b0", wx, wy, 4, 1);
      px(g, "#1a1424", wx, wy + 3, 4, 1);
    }
  } else {
    floorTile(g, th, v);
    paint(g, TREE, { O: "#183018", G: "#3c8c3c", L: "#68b858", D: "#286428", T: "#8a5a2a" }, v % 2 === 1);
  }
}

function vendorTile(g: CanvasRenderingContext2D, th: Theme, v: number) {
  if (indoor(th)) {
    floorTile(g, th, v);
    px(g, "#4a2a18", 0, 0, 16, 8);
    const bottles = ["#3a9a4a", "#c08a2a", "#d8e8f0", "#8a2a2a", "#3a9a4a", "#c08a2a"];
    for (let i = 0; i < 6; i++) { px(g, bottles[(i + v) % 6], 1 + i * 2 + (i > 2 ? 1 : 0), 2, 1, 4); px(g, "#f0f0f0", 1 + i * 2 + (i > 2 ? 1 : 0), 1, 1, 1); }
    px(g, "#2a1808", 0, 6, 16, 1);
    px(g, "#c0c0c8", 5, 7, 1, 3); px(g, "#c0c0c8", 9, 7, 1, 3);
    px(g, "#8a5a2c", 0, 9, 16, 2); px(g, "#a8743c", 0, 9, 16, 1);
    px(g, "#6a3a1c", 0, 11, 16, 4); px(g, "#3a1e0c", 0, 15, 16, 1);
    px(g, "#f0d050", 3, 8, 2, 1); px(g, "#f8f8f0", 3, 7, 2, 1);
  } else {
    floorTile(g, th, v);
    px(g, "#6a4a2a", 1, 4, 1, 10); px(g, "#6a4a2a", 14, 4, 1, 10);
    for (let x = 0; x < 16; x += 2) px(g, (x / 2) % 2 ? "#f8f0e0" : "#e04848", x, 1, 2, 4);
    for (let x = 0; x < 16; x += 2) px(g, (x / 2) % 2 ? "#f8f0e0" : "#e04848", x, 5, 1, 1);
    px(g, "#a02828", 0, 0, 16, 1);
    px(g, "#e8d0a0", 2, 6, 12, 4);
    px(g, "#f0c030", 4, 8, 2, 1); px(g, "#e05030", 7, 8, 2, 1); px(g, "#80c040", 10, 8, 2, 1);
    px(g, "#c88a5a", 0, 10, 16, 1); px(g, "#a86a3a", 0, 11, 16, 3); px(g, "#8a5228", 0, 13, 16, 1); px(g, "#3a2010", 0, 14, 16, 1);
  }
}

function tentTile(g: CanvasRenderingContext2D, th: Theme, v: number) {
  floorTile(g, th, v);
  if (indoor(th)) {
    const back = th === "theater" ? "#8a6a2a" : "#8a2a2a", seat = th === "theater" ? "#b08a3a" : "#a83a3a";
    px(g, back, 2, 5, 12, 4); px(g, shade(back, 1.2), 2, 5, 12, 1);
    px(g, seat, 2, 9, 12, 3); px(g, shade(seat, 0.8), 8, 9, 1, 3);
    px(g, shade(back, 0.8), 1, 7, 2, 6); px(g, shade(back, 0.8), 13, 7, 2, 6);
    px(g, "#2a1810", 2, 13, 1, 2); px(g, "#2a1810", 13, 13, 1, 2);
    return;
  }
  const cols = [["#f08a30", "#c05a18"], ["#4a8ad8", "#2a5aa0"], ["#58b048", "#2e7a2a"], ["#e8c840", "#b08a20"]][v];
  for (let y = 2; y < 15; y++) {
    const hw = (y - 2) * 0.55 + 0.6;
    for (let x = 0; x < 16; x++) {
      const d = Math.abs(x + 0.5 - 8);
      if (d > hw) continue;
      const edge = d > hw - 1 || y === 14;
      const door = y >= 9 && d <= (y - 8) * 0.45;
      px(g, edge ? "#201818" : door ? "#2a1e1a" : x < 8 ? cols[0] : cols[1], x, y);
    }
  }
}

function waterTile(g: CanvasRenderingContext2D, th: Theme, v: number) {
  floorTile(g, th, v);
  px(g, "#9a9aa4", 2, 10, 12, 2); px(g, "#6a6a74", 3, 12, 1, 3); px(g, "#6a6a74", 12, 12, 1, 3);
  px(g, "#2850a0", 6, 1, 4, 2);
  px(g, "#58a0f0", 4, 3, 8, 7); px(g, "#a0d0ff", 5, 4, 1, 5); px(g, "#3a78c8", 4, 6, 8, 1);
  px(g, "#d0d0d8", 7, 9, 2, 1);
}

function portaTile(g: CanvasRenderingContext2D, th: Theme, v: number) {
  floorTile(g, th, v);
  if (indoor(th)) {
    px(g, "#4a2a14", 2, 0, 12, 16); px(g, "#a0683a", 3, 1, 10, 15); px(g, "#b8804a", 3, 1, 10, 1);
    px(g, "#f0f0f0", 6, 3, 4, 3); px(g, "#3a6ad0", 7, 4, 2, 1); px(g, "#f0c030", 11, 9, 1, 1);
    return;
  }
  px(g, "#102040", 2, 0, 12, 16); px(g, "#2050a0", 3, 1, 10, 3); px(g, "#3070c0", 3, 4, 10, 11);
  px(g, "#4888d8", 5, 5, 6, 10); px(g, "#f0e060", 7, 6, 2, 2); px(g, "#4888d8", 8, 6, 1, 1);
  px(g, "#102040", 10, 10, 1, 1);
}

function stageTile(g: CanvasRenderingContext2D, front: boolean) {
  px(g, "#4a3450", 0, 0, 16, 16);
  for (let y = 0; y < 16; y += 4) { px(g, "#5a4462", 0, y, 16, 1); px(g, "#36243c", 0, y + 3, 16, 1); }
  if (front) {
    px(g, "#1a1020", 0, 11, 16, 5); px(g, "#2c2034", 0, 11, 16, 1);
    for (let x = 2; x < 16; x += 6) px(g, "#ffd36a", x, 13, 2, 1);
  }
}

const tileCache: Record<string, HTMLCanvasElement> = {};
function tileCanvas(th: Theme, tile: number, v: number, front: boolean): HTMLCanvasElement {
  const key = th + tile + "_" + v + (front ? "f" : "");
  const hit = tileCache[key];
  if (hit) return hit;
  const [c, g] = mk(N, N);
  if (tile === T.WALL) wallTile(g, th, v);
  else if (tile === T.CROWD) crowdTile(g, th, v);
  else if (tile === T.PATH) pathTile(g, th, v);
  else if (tile === T.VENDOR) vendorTile(g, th, v);
  else if (tile === T.TENT) tentTile(g, th, v);
  else if (tile === T.WATER) waterTile(g, th, v);
  else if (tile === T.PORTA) portaTile(g, th, v);
  else if (tile === T.STAGE) stageTile(g, front);
  else floorTile(g, th, v);
  tileCache[key] = c;
  return c;
}

// ─── afters doors and signposts ─────────────────────────────

const TENT_COLORS = ["orange", "blue", "green", "yellow"];
/** The color a tent tile is drawn in (the same variant the tile painter picks). */
export function tentColor(x: number, y: number): string {
  return TENT_COLORS[Math.floor(hash(x, y, 0) * 4)];
}

function drawSpotSprite(ctx: CanvasRenderingContext2D, sp: RenderSpot, th: Theme, frame: number) {
  const x = sp.x * N, y = sp.y * N;
  if (sp.kind === "fire") {
    ctx.drawImage(tileCanvas(th, T.GRASS, 1, false), x, y);
    px(ctx, "#5a5a62", x + 2, y + 11, 12, 3); px(ctx, "#7a7a84", x + 3, y + 11, 3, 1); px(ctx, "#7a7a84", x + 10, y + 12, 3, 1);
    px(ctx, "#6a3a1a", x + 3, y + 10, 10, 2); px(ctx, "#4a2810", x + 5, y + 9, 6, 1);
    const f = Math.floor(frame / 6) % 3;
    const h = [7, 9, 8][f], w = [6, 5, 7][f];
    px(ctx, "#e04018", x + 8 - Math.ceil(w / 2), y + 10 - h + 3, w, h - 3);
    px(ctx, "#f8a020", x + 7 - (f === 1 ? 1 : 0), y + 10 - h + 4, 3, h - 5);
    px(ctx, "#fff0a0", x + 7, y + 7, 2, 2);
    if (f === 2) px(ctx, "#f8a020", x + 10, y + 2, 1, 2);
    return;
  }
  if (sp.kind === "smoke") {
    // A corner of the wall with an ash bin, a few glowing ember tips and smoke curling up.
    ctx.drawImage(tileCanvas(th, T.WALL, 0, false), x, y);
    px(ctx, "#2a2a32", x + 2, y + 6, 12, 10); px(ctx, "#3c3c46", x + 2, y + 6, 12, 1);
    px(ctx, "#101018", x + 3, y + 8, 10, 6);
    px(ctx, "#8a8a94", x + 3, y + 9, 2, 1); px(ctx, "#8a8a94", x + 8, y + 11, 3, 1); px(ctx, "#6a6a74", x + 6, y + 13, 2, 1);
    const glowOn = Math.floor(frame / 14) % 3 !== 0;
    px(ctx, glowOn ? "#ff5028" : "#a03018", x + 4, y + 7, 1, 1);
    px(ctx, glowOn ? "#ffa040" : "#c05020", x + 11, y + 7, 1, 1);
    for (let i = 0; i < 3; i++) {
      const t = ((frame + i * 20) % 60) / 60;
      const sx = x + 4 + i * 3 + Math.round(Math.sin(t * 6 + i) * 1.5), sy = y + 6 - Math.round(t * 12);
      ctx.globalAlpha = 0.5 * (1 - t);
      px(ctx, "#d0d0d8", sx, sy, 2, 2);
      ctx.globalAlpha = 1;
    }
    return;
  }
  if (sp.kind === "sign") {
    ctx.drawImage(tileCanvas(th, T.GRASS, 0, false), x, y);
    px(ctx, "#202028", x + 7, y + 6, 2, 10);
    px(ctx, "#101018", x + 1, y - 2, 14, 9);
    const on = Math.floor(frame / 40) % 7 !== 0;
    px(ctx, on ? sp.color : shade(sp.color, 0.45), x + 2, y - 1, 12, 7);
    px(ctx, "#101018", x + 4, y + 1, 8, 1); px(ctx, "#101018", x + 4, y + 3, 6, 1);
    return;
  }
  px(ctx, "#1a1424", x + 3, y + 2, 10, 14);
  px(ctx, shade(sp.color, 0.35), x + 4, y + 3, 8, 13);
  px(ctx, shade(sp.color, 0.55), x + 4, y + 3, 8, 1);
  px(ctx, "#f8e0a0", x + 10, y + 9, 1, 2);
  px(ctx, sp.color, x + 5, y, 6, 2);
  px(ctx, "#2a2236", x + 2, y + 15, 12, 1);
}

function drawSpotLabels(ctx: CanvasRenderingContext2D, spots: RenderSpot[], camX: number, camY: number, frame: number) {
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const shown = ctx.canvas.clientWidth || cw;
  const k = Math.max(1, Math.min(2.2, 0.92 * cw / shown));
  ctx.font = `${Math.round(7 * k)}px 'Press Start 2P', monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  spots.forEach((sp, i) => {
    if (!sp.label) return;
    let sx = (sp.x * N + 8 - camX) * SCALE; const sy = (sp.y * N - (sp.kind === "sign" || sp.kind === "smoke" ? 8 : 4) - camY) * SCALE;
    if (sx < -60 || sx > cw + 60 || sy < -20 || sy > ch + 20) return;
    const w = ctx.measureText(sp.label).width + 10 * k, h = 13 * k;
    sx = Math.max(w / 2 + 2, Math.min(cw - w / 2 - 2, sx)); // signs on the map edge stay readable
    const flick = (Math.floor(frame / 9) + i * 5) % 37 === 0 ? 0.5 : 1;
    ctx.fillStyle = "rgba(10,6,20,0.82)";
    ctx.fillRect(sx - w / 2, sy - h / 2, w, h);
    ctx.strokeStyle = rgba(sp.color, 0.8 * flick); ctx.lineWidth = Math.max(1, k);
    ctx.strokeRect(sx - w / 2 + 0.5, sy - h / 2 + 0.5, w - 1, h - 1);
    ctx.shadowColor = sp.color; ctx.shadowBlur = 6 * k * flick;
    ctx.fillStyle = flick < 1 ? shade(sp.color, 0.6) : sp.color;
    ctx.fillText(sp.label, sx, sy + 1);
    ctx.shadowBlur = 0;
  });
  ctx.textAlign = "left";
}

// ─── per-map derived data ───────────────────────────────────

export interface Region { x0: number; y0: number; x1: number; y1: number; }
interface Fan { x: number; y: number; tx: number; ty: number; dir: Dir; look: Look; s1: number; s2: number; s3: number; stage: number; }
interface MapInfo { regions: Region[]; fans: Fan[]; glows: { x: number; y: number; color: string; r: number }[]; }
const mapInfoCache = new WeakMap<number[][], MapInfo>();

function mapInfo(map: number[][]): MapInfo {
  const hit = mapInfoCache.get(map);
  if (hit) return hit;
  const rows = map.length, cols = map[0].length;
  const seen: boolean[][] = map.map(r => r.map(() => false));
  const regions: Region[] = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (map[y][x] !== T.STAGE || seen[y][x]) continue;
    const r: Region = { x0: x, y0: y, x1: x, y1: y };
    const stack = [[x, y]];
    seen[y][x] = true;
    while (stack.length) {
      const p = stack.pop() as number[];
      r.x0 = Math.min(r.x0, p[0]); r.x1 = Math.max(r.x1, p[0]); r.y0 = Math.min(r.y0, p[1]); r.y1 = Math.max(r.y1, p[1]);
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const d of nb) {
        const nx = p[0] + d[0], ny = p[1] + d[1];
        if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny][nx] && map[ny][nx] === T.STAGE) { seen[ny][nx] = true; stack.push([nx, ny]); }
      }
    }
    regions.push(r);
  }

  const nearestStage = (x: number, y: number): { dir: Dir; idx: number } => {
    let best = 1e9, bdx = 0, bdy = -1, idx = 0;
    regions.forEach((r, i) => {
      const sx = Math.max(r.x0, Math.min(r.x1, x)), sy = Math.max(r.y0, Math.min(r.y1, y));
      const d = Math.abs(sx - x) + Math.abs(sy - y);
      if (d < best) { best = d; bdx = sx - x; bdy = sy - y; idx = i; }
    });
    const dir: Dir = Math.abs(bdy) >= Math.abs(bdx) ? (bdy > 0 ? "down" : "up") : (bdx > 0 ? "right" : "left");
    return { dir, idx };
  };

  const fans: Fan[] = [];
  const isCrowd = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows && map[y][x] === T.CROWD;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const t = map[y][x];
    const edge = t === T.GRASS && (isCrowd(x + 1, y) || isCrowd(x - 1, y) || isCrowd(x, y + 1) || isCrowd(x, y - 1));
    if (t !== T.CROWD && !(edge && hash(x, y, 11) < 0.35)) continue;
    const ns = nearestStage(x, y);
    fans.push({
      x: x * N + Math.round(hash(x, y, 1) * 6) - 3, y: y * N + Math.round(hash(x, y, 2) * 4) - 5,
      tx: x, ty: y, dir: ns.dir, look: fanLooks[Math.floor(hash(x, y, 5) * fanLooks.length)],
      s1: hash(x, y, 6), s2: hash(x, y, 8), s3: hash(x, y, 10), stage: ns.idx,
    });
  }

  const glows: MapInfo["glows"] = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const t = map[y][x];
    if (t === T.VENDOR) glows.push({ x: x * N + 8, y: y * N + 8, color: "#ffc860", r: 26 });
    else if (t === T.WATER) glows.push({ x: x * N + 8, y: y * N + 8, color: "#60b0ff", r: 16 });
    else if (t === T.PORTA) glows.push({ x: x * N + 8, y: y * N + 4, color: "#e0f0ff", r: 12 });
  }

  const info = { regions, fans, glows };
  mapInfoCache.set(map, info);
  return info;
}

/** Each connected block of stage tiles, in row-major order of its first tile. */
export function stageRegions(map: number[][]): Region[] { return mapInfo(map).regions; }

// What a given stage shows: its own schedule at festivals, otherwise the venue's one phase.
function showAt(data: RenderData, i: number): { phase: RenderPhase | null; progress: number } {
  const st = data.stages && data.stages[i];
  return st ? st : { phase: data.phase, progress: data.phaseProgress };
}
const isLive = (ph: RenderPhase | null) => !!ph && ph.headyMult > 0;

// ─── stage dressing ─────────────────────────────────────────

const LED = ["#ff3070", "#30a0ff", "#a040ff", "#40ff90", "#ffd040"];
const BEAM = ["#ff3070", "#30a0ff", "#a040ff", "#40ff90", "#ffd040", "#ff8030"];

function lamps(r: Region, headliner: boolean): { x: number; y: number }[] {
  const L = r.x0 * N, R = (r.x1 + 1) * N;
  const n = headliner ? Math.max(3, r.x1 - r.x0 + 1) : 2;
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) out.push({ x: Math.round(L + (R - L) * (i + 0.5) / n), y: r.y0 * N - 9 });
  return out;
}

function speaker(ctx: CanvasRenderingContext2D, x: number, y: number, thump: boolean) {
  for (let k = 0; k < 2; k++) {
    const yy = y + k * 10;
    px(ctx, "#121014", x, yy, 12, 10); px(ctx, "#34323c", x, yy, 12, 1); px(ctx, "#34323c", x, yy, 1, 10);
    px(ctx, "#4a4852", x + 3, yy + 2, 6, 6); px(ctx, "#121014", x + 4, yy + 3, 4, 4);
    px(ctx, thump ? "#8a8894" : "#3a3842", x + 5, yy + 4, 2, 2);
  }
}

function guitar(ctx: CanvasRenderingContext2D, x: number, y: number, body: string) {
  px(ctx, body, x + 3, y + 10, 5, 3); px(ctx, body, x + 4, y + 13, 3, 1); px(ctx, "#181018", x + 5, y + 11, 1, 1);
  for (let i = 0; i < 6; i++) px(ctx, "#c8a060", x + 8 + i, y + 10 - Math.round(i * 0.8));
  px(ctx, "#181018", x + 13, y + 4, 2, 2);
}

function drumKit(ctx: CanvasRenderingContext2D, cx: number, ky: number, hit: boolean) {
  const cym = hit ? "#fff4a0" : "#e0c048";
  px(ctx, "#808088", cx - 11, ky - 3, 1, 10); px(ctx, "#808088", cx + 10, ky - 4, 1, 11);
  px(ctx, cym, cx - 14, ky - 4, 6, 1); px(ctx, cym, cx + 8, ky - 5, 6, 1);
  px(ctx, "#d8d8e0", cx - 9, ky - 1, 4, 3); px(ctx, "#d8d8e0", cx + 5, ky - 1, 4, 3);
  px(ctx, "#c02030", cx - 5, ky, 10, 8); px(ctx, "#f0f0f0", cx - 4, ky + 1, 8, 6);
  px(ctx, "#c02030", cx - 1, ky + 3, 2, 2);
  px(ctx, "#c02030", cx - 4, ky - 1, 8, 1);
}

function drawStage(ctx: CanvasRenderingContext2D, r: Region, active: boolean, headliner: boolean, frame: number, beatPhase: number) {
  const L = r.x0 * N, R = (r.x1 + 1) * N, top = r.y0 * N, w = R - L, cx = Math.round((L + R) / 2);
  const thump = active && beatPhase < 0.25;

  px(ctx, "#1a1024", L, top - 8, w, 9);
  for (let x = L + 2; x < R - 1; x += 4) {
    const on = active && ((Math.floor(x / 4) + Math.floor(frame / 8)) % 3 === 0);
    px(ctx, on ? LED[Math.floor(x / 4) % LED.length] : "#2e2040", x, top - 5, 2, 2);
  }
  px(ctx, "#9aa0a8", L - 6, top - 14, w + 12, 1); px(ctx, "#9aa0a8", L - 6, top - 10, w + 12, 1);
  for (let x = L - 6; x < R + 6; x += 4) { px(ctx, "#6a7078", x, top - 13, 1, 3); px(ctx, "#6a7078", x + 2, top - 12); }
  lamps(r, headliner).forEach((l, i) => {
    px(ctx, "#202024", l.x - 2, l.y - 1, 4, 3);
    px(ctx, active ? BEAM[(i + Math.floor(frame / BEAT / 8)) % BEAM.length] : "#5a5060", l.x - 1, l.y + 2, 2, 1);
  });

  if (w >= 64) {
    speaker(ctx, L + 1, top - 6, thump);
    speaker(ctx, R - 13, top - 6, thump);
  }

  const band = headliner ? BAND_HEAD : BAND_OPEN;
  const showBand = active;
  const deep = r.y1 > r.y0;
  const frontY = r.y1 * N - 4;
  const bob = (s: number) => (active && (beatPhase + s) % 1 < 0.3 ? 1 : 0);

  if (deep && w >= 48) {
    const ky = (r.y1 - 1) * N + 8;
    if (showBand && headliner) ctx.drawImage(sprite(BAND_HEAD.drums, "down", 0), cx - 8, ky - 12 + bob(0.5));
    drumKit(ctx, cx, ky, thump);
  }

  if (!showBand) return;
  const step = Math.floor(frame / (BEAT / 2)) % 2;
  const gx = w >= 80 ? 22 : 15;
  ctx.drawImage(sprite(band.singer, "down", 0), cx - 8, frontY + bob(0));
  px(ctx, "#a8a8b0", cx + 4, frontY + 8, 1, 8); px(ctx, "#303030", cx + 3, frontY + 7, 2, 2);
  ctx.drawImage(sprite(band.guitar, "down", step), cx - 8 - gx, frontY + bob(0.3));
  guitar(ctx, cx - 8 - gx, frontY + bob(0.3), "#c83a2a");
  if (headliner && w >= 80) {
    ctx.drawImage(sprite(BAND_HEAD.bass, "down", step ? 0 : 1), cx - 8 + gx, frontY + bob(0.6));
    guitar(ctx, cx - 8 + gx, frontY + bob(0.6), "#2a2a2a");
  }
}

function drawBeams(ctx: CanvasRenderingContext2D, r: Region, frame: number, headliner: boolean) {
  const beat = Math.floor(frame / BEAT);
  lamps(r, headliner).forEach((l, i) => {
    const sp = headliner ? 0.024 : 0.013;
    const tx = l.x + Math.sin(frame * sp + i * 1.7) * (headliner ? 56 : 30);
    const ty = (r.y1 + 1) * N + 30 + Math.cos(frame * sp * 0.8 + i) * 18;
    const col = BEAM[(i + Math.floor(beat / 8)) % BEAM.length];
    const grad = ctx.createLinearGradient(l.x, l.y, tx, ty);
    grad.addColorStop(0, rgba(col, 0.45));
    grad.addColorStop(1, rgba(col, 0.05));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(l.x - 1, l.y + 2); ctx.lineTo(l.x + 1, l.y + 2); ctx.lineTo(tx + 13, ty); ctx.lineTo(tx - 13, ty);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(col, 0.24);
    ctx.beginPath(); ctx.ellipse(tx, ty, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  });
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// ─── actors ─────────────────────────────────────────────────

function track(anim: AnimState, key: string, tx: number, ty: number, dir?: Dir): Actor {
  const X = tx * N, Y = ty * N;
  let a = anim.actors[key];
  if (!a) { a = { x: X, y: Y, dir: dir || "down", walk: 0, moving: false }; anim.actors[key] = a; return a; }
  const dx = X - a.x, dy = Y - a.y;
  if (Math.abs(dx) > N * 3 || Math.abs(dy) > N * 3) { a.x = X; a.y = Y; }
  else {
    const sp = Math.max(1.6, (Math.abs(dx) + Math.abs(dy)) * 0.18);
    a.x += Math.abs(dx) <= sp ? dx : Math.sign(dx) * sp;
    a.y += Math.abs(dy) <= sp ? dy : Math.sign(dy) * sp;
  }
  a.moving = Math.abs(X - a.x) + Math.abs(Y - a.y) > 0.3;
  if (dir) a.dir = dir;
  else if (Math.abs(dx) + Math.abs(dy) > 0.5) a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
  if (a.moving) a.walk++; else a.walk = 0;
  return a;
}

function drawActor(ctx: CanvasRenderingContext2D, a: Actor, look: Look, bob: number, pose?: Pose) {
  const frame = a.moving ? Math.floor(a.walk / 6) % 4 : 0;
  const x = Math.round(a.x), y = Math.round(a.y) - 3 + bob;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(x + 3, Math.round(a.y) + 13, 10, 2);
  ctx.fillRect(x + 4, Math.round(a.y) + 12, 8, 1);
  ctx.drawImage(sprite(look, pose || a.dir, frame), x, y);
}

// ─── HUD boxes (screen space) ───────────────────────────────

function pokeBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = "#283040"; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#f8f8f0"; ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  ctx.strokeStyle = "#6878a0"; ctx.lineWidth = 2; ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? cur + " " + w : w;
    if (ctx.measureText(next).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

// Messages stay up until the player dismisses them (Space / A / tap), Pokémon style.
/** True while a message is on screen or waiting. Pass the app's log sequence to count lines not drawn yet. */
export function messageShowing(anim: AnimState, seq?: number): boolean {
  return !!anim.msgText || anim.msgQueue.length > 0 || (seq !== undefined && seq !== anim.msgSeq);
}
/** True once every message has been read and dismissed. */
export function messagesIdle(anim: AnimState): boolean {
  return !messageShowing(anim);
}
/** First press finishes the typing, the next one moves on to the next line. */
export function advanceMessage(anim: AnimState): boolean {
  if (!anim.msgText) return false;
  const typed = (anim.frame - anim.msgStart) * 1.4 >= anim.msgText.length;
  if (!typed) { anim.msgStart = anim.frame - Math.ceil(anim.msgText.length / 1.4) - 1; return true; }
  anim.msgText = anim.msgQueue.length > 0 ? (anim.msgQueue.shift() as string) : null;
  anim.msgStart = anim.frame;
  return true;
}

function nextMessage(data: RenderData, anim: AnimState) {
  if (data.messageSeq !== anim.msgSeq) {
    const n = Math.max(0, Math.min(data.messages.length, data.messageSeq - anim.msgSeq));
    for (let i = n - 1; i >= 0; i--) anim.msgQueue.push(data.messages[i]);
    if (anim.msgQueue.length > 12) anim.msgQueue.splice(0, anim.msgQueue.length - 12);
    anim.msgSeq = data.messageSeq;
  }
  if (!anim.msgText && anim.msgQueue.length > 0) { anim.msgText = anim.msgQueue.shift() as string; anim.msgStart = anim.frame; }
}

function drawHud(ctx: CanvasRenderingContext2D, data: RenderData, anim: AnimState, playerScreenY: number) {
  nextMessage(data, anim);
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  // When the canvas is shrunk to fit a phone, scale text up so it stays readable on screen.
  const shown = ctx.canvas.clientWidth || cw;
  const k = Math.max(1, Math.min(2.2, 0.92 * cw / shown));
  const pad = Math.round(10 * k);
  const age = anim.frame - anim.msgStart;
  const bw = cw - pad * 2, bx = pad;
  // Fit the current message in at most 3 lines, shrinking the font a little if it's long.
  let fk = k;
  let lines: string[] = [];
  if (anim.msgText) {
    for (let tries = 0; tries < 6; tries++) {
      ctx.font = `${Math.round(12 * fk)}px 'Press Start 2P', monospace`;
      lines = wrap(ctx, anim.msgText, bw - Math.round(52 * k));
      if (lines.length <= 3 || fk <= 1) break;
      fk = Math.max(1, fk * 0.9);
    }
    lines = lines.slice(0, 3);
  }
  const lineH = Math.round(24 * fk);
  const bh = Math.round(40 * k) + lineH * Math.max(2, lines.length);
  const boxOnTop = playerScreenY > ch * 0.55;
  const showBox = !!anim.msgText;

  const ph = data.phase;
  const live = !!ph && ph.headyMult > 0;
  const label = data.clock && ph && ph.label ? `${data.clock}  ${ph.label}` : data.clock ? data.clock : ph && ph.label ? ph.label : !ph ? "DOORS OPEN" : live ? (ph.isHeadliner ? "♪ HEADLINER LIVE" : "♪ OPENER LIVE") : ph.name.toUpperCase();
  ctx.font = `${Math.round(11 * k)}px 'Press Start 2P', monospace`;
  ctx.textBaseline = "middle";
  const lh = Math.round(36 * k);
  const w = Math.ceil(ctx.measureText(label).width) + Math.round(34 * k);
  const ly = showBox && boxOnTop ? ch - lh - pad : pad;
  pokeBox(ctx, pad, ly, w, lh);
  ctx.fillStyle = live ? "#c02848" : "#202028";
  ctx.fillText(label, pad + Math.round(17 * k), ly + lh / 2 + 1);

  // Heady zone status, right next to the label while a set is on.
  if (data.zone && live) {
    const inZ = data.zone.inZone;
    const zt = inZ ? "HEADY +" : "GET IN THE GOLD";
    ctx.font = `${Math.round(9 * k)}px 'Press Start 2P', monospace`;
    const zw = Math.ceil(ctx.measureText(zt).width) + Math.round(24 * k), zh = Math.round(28 * k);
    const zx = pad + w + Math.round(6 * k);
    if (zx + zw < cw - pad) {
      ctx.fillStyle = "#283040"; ctx.fillRect(zx, ly + (lh - zh) / 2, zw, zh);
      ctx.fillStyle = inZ ? "#fff0b0" : "#303848"; ctx.fillRect(zx + 3, ly + (lh - zh) / 2 + 3, zw - 6, zh - 6);
      ctx.fillStyle = inZ ? "#9a6a00" : "#a0a8b8";
      ctx.fillText(zt, zx + Math.round(12 * k), ly + lh / 2 + 1);
    }
  }

  // Passive toasts: never block the player, and clear on their own.
  if (data.toasts && data.toasts.length) {
    let ty = showBox && boxOnTop ? pad + bh + pad : pad + lh + Math.round(8 * k);
    data.toasts.slice(-3).forEach(t => {
      let fs = Math.round(9 * k);
      ctx.font = `${fs}px 'Press Start 2P', monospace`;
      while (ctx.measureText(t).width > cw * 0.55 && fs > 6) { fs--; ctx.font = `${fs}px 'Press Start 2P', monospace`; }
      const tw = Math.ceil(ctx.measureText(t).width) + Math.round(20 * k), th2 = Math.round(26 * k);
      const tx = cw - tw - pad;
      ctx.fillStyle = "rgba(16,16,28,0.9)"; ctx.fillRect(tx, ty, tw, th2);
      ctx.strokeStyle = "#6878a0"; ctx.lineWidth = 2; ctx.strokeRect(tx + 1, ty + 1, tw - 2, th2 - 2);
      ctx.fillStyle = "#f8f8f0"; ctx.fillText(t, tx + Math.round(10 * k), ty + th2 / 2 + 1);
      ty += th2 + Math.round(6 * k);
    });
  }

  if (showBox && anim.msgText) {
    const by = boxOnTop ? pad : ch - bh - pad;
    pokeBox(ctx, bx, by, bw, bh);
    ctx.font = `${Math.round(12 * fk)}px 'Press Start 2P', monospace`;
    ctx.fillStyle = "#202028";
    ctx.textBaseline = "alphabetic";
    let left = Math.floor(age * 1.4);
    lines.forEach((ln, i) => {
      ctx.fillText(ln.slice(0, Math.max(0, left)), bx + Math.round(22 * k), by + Math.round(33 * k) + i * lineH);
      left -= ln.length;
    });
    if (left > 0) {
      // Fully typed: show how to continue, and how many lines are still waiting.
      const more = anim.msgQueue.length;
      const hint = (data.nextHint || "SPACE") + (more > 0 ? ` (${more} more)` : "");
      ctx.font = `${Math.round(8 * k)}px 'Press Start 2P', monospace`;
      ctx.fillStyle = "#6878a0";
      ctx.textAlign = "right";
      ctx.fillText(hint, bx + bw - Math.round(40 * k), by + bh - Math.round(15 * k));
      ctx.textAlign = "left";
      ctx.fillStyle = "#202028";
      if (Math.floor(anim.frame / 20) % 2 === 0) {
        const ax = bx + bw - Math.round(26 * k), ay = by + bh - Math.round(22 * k), a = Math.round(6 * k);
        ctx.beginPath();
        ctx.moveTo(ax - a, ay); ctx.lineTo(ax + a, ay); ctx.lineTo(ax, ay + a);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  if (data.paused) {
    ctx.fillStyle = "rgba(8,6,20,0.55)";
    ctx.fillRect(0, 0, cw, ch);
  }
}

function crowdDensity(ph: RenderPhase | null, progress: number): number {
  const live = !!ph && ph.headyMult > 0;
  return !ph ? 0.45 : live ? 1 : 0.45 + 0.5 * progress;
}

/** Tiles where a crowd fan is currently drawn, so chatter only comes from someone who's actually there. */
export function visibleFanTiles(map: number[][], phase: RenderPhase | null, progress: number, stages?: StageShow[]): { x: number; y: number }[] {
  const d = crowdDensity(phase, progress);
  return mapInfo(map).fans.filter(f => {
    const st = stages && stages[f.stage];
    return f.s1 <= (st ? crowdDensity(st.phase, st.progress) : d);
  }).map(f => ({ x: f.tx, y: f.ty }));
}

// Big centered announcement when the show changes phase (a set starts, set break, show over).
function drawBanner(ctx: CanvasRenderingContext2D, data: RenderData, anim: AnimState) {
  const name = data.phase ? data.phase.name : null;
  if (name !== anim.bannerPhase) {
    const first = anim.bannerPhase === null && anim.frame < 5;
    anim.bannerPhase = name;
    if (name && !first && name !== "Pre-show") anim.bannerStart = anim.frame;
  }
  const age = anim.frame - anim.bannerStart;
  if (!name || age > 150) return;
  const ph = data.phase as RenderPhase;
  const live = ph.headyMult > 0;
  const text = live ? (ph.isHeadliner || ph.headyMult >= 1 ? `🎸 ${name.toUpperCase()}` : `🎵 ${name.toUpperCase()}`) : name === "Show's over" ? "THAT'S THE SHOW" : name.toUpperCase();
  const sub = ph.sub ? ph.sub : live ? "THE BAND IS ON. GET IN THE GLOW!" : name === "Show's over" ? "WHAT A NIGHT" : "BATHROOM RUN? NOW'S THE TIME";
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const shown = ctx.canvas.clientWidth || cw;
  const k = Math.max(1, Math.min(2.2, 0.92 * cw / shown));
  const pop = age < 10 ? 0.6 + age * 0.04 : 1;
  const alpha = age > 120 ? (150 - age) / 30 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.translate(cw / 2, ch * 0.42);
  ctx.scale(pop, pop);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = Math.round(26 * k);
  ctx.font = `${size}px 'Press Start 2P', monospace`;
  while (ctx.measureText(text).width > cw * 0.86 && size > 10) { size -= 2; ctx.font = `${size}px 'Press Start 2P', monospace`; }
  const flash = Math.floor(age / 6) % 2 === 0;
  ctx.fillStyle = "rgba(10,6,20,0.72)";
  ctx.fillRect(-cw / pop, -size * 1.1, (cw * 2) / pop, size * 2.2 + 44 * k);
  ctx.fillStyle = live ? "#ffd84a" : "#6878a0";
  ctx.fillRect(-cw / pop, -size * 1.1, (cw * 2) / pop, 2 * k);
  ctx.fillRect(-cw / pop, size * 1.1 + 44 * k - 2 * k, (cw * 2) / pop, 2 * k);
  ctx.fillStyle = "#181020";
  ctx.fillText(text, 3 * k, 3 * k);
  ctx.fillStyle = live ? (flash ? "#ffd84a" : "#ff5a7a") : "#f8f8f0";
  ctx.fillText(text, 0, 0);
  ctx.font = `${Math.round(10 * k)}px 'Press Start 2P', monospace`;
  ctx.fillStyle = "#181020";
  ctx.fillText(sub, 2 * k, 34 * k + 2 * k);
  ctx.fillStyle = "#f8f8f0";
  ctx.fillText(sub, 0, 34 * k);
  ctx.restore();
}

function drawBubbles(ctx: CanvasRenderingContext2D, data: RenderData, anim: AnimState, camX: number, camY: number) {
  if (!data.bubbles.length) return;
  const cw = ctx.canvas.width;
  const shown = ctx.canvas.clientWidth || cw;
  const k = Math.max(1, Math.min(2.2, 0.92 * cw / shown));
  ctx.font = `${Math.round(10 * k)}px 'Press Start 2P', monospace`;
  ctx.textBaseline = "alphabetic";
  data.bubbles.forEach(b => {
    if (anim.bubbleSeen[b.id] === undefined) anim.bubbleSeen[b.id] = anim.frame;
    const age = anim.frame - anim.bubbleSeen[b.id];
    const lines = wrap(ctx, b.text, Math.round((b.text.length > 45 ? 210 : 150) * k)).slice(0, 5);
    const lh = Math.round(14 * k), padX = Math.round(8 * k), padY = Math.round(8 * k);
    const w = Math.max.apply(null, lines.map(l => ctx.measureText(l).width)) + padX * 2;
    const h = lines.length * lh + padY * 2 - Math.round(3 * k);
    const ax = (b.x * N + 8 - camX) * SCALE, ay = (b.y * N - 6 - camY) * SCALE - Math.min(4, age) * k;
    const x = Math.max(4, Math.min(cw - w - 4, ax - w / 2)), y = Math.max(4, ay - h - Math.round(8 * k));
    ctx.globalAlpha = Math.min(1, age / 6);
    ctx.fillStyle = "#202028";
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = "#f8f8f0";
    ctx.fillRect(x, y, w, h);
    const tx = Math.max(x + 6, Math.min(x + w - 6, ax));
    ctx.beginPath(); ctx.moveTo(tx - 6 * k, y + h); ctx.lineTo(tx + 6 * k, y + h); ctx.lineTo(tx, y + h + 7 * k); ctx.closePath();
    ctx.fillStyle = "#202028"; ctx.fill();
    ctx.beginPath(); ctx.moveTo(tx - 4 * k, y + h - 1); ctx.lineTo(tx + 4 * k, y + h - 1); ctx.lineTo(tx, y + h + 4 * k); ctx.closePath();
    ctx.fillStyle = "#f8f8f0"; ctx.fill();
    ctx.fillStyle = "#202028";
    lines.forEach((ln, i) => ctx.fillText(ln, x + padX, y + padY + lh * (i + 1) - Math.round(4 * k)));
    ctx.globalAlpha = 1;
  });
}

// ─── what you took: screen effects ──────────────────────────

let postCanvas: HTMLCanvasElement | null = null;
function copyOf(ctx: CanvasRenderingContext2D): HTMLCanvasElement {
  const c = ctx.canvas;
  if (!postCanvas) postCanvas = document.createElement("canvas");
  if (postCanvas.width !== c.width || postCanvas.height !== c.height) { postCanvas.width = c.width; postCanvas.height = c.height; }
  const g = postCanvas.getContext("2d") as CanvasRenderingContext2D;
  g.clearRect(0, 0, c.width, c.height);
  g.drawImage(c, 0, 0);
  return postCanvas;
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  ctx.fillStyle = col;
  ctx.fillRect(x - r, y - 1, r * 2, 3); ctx.fillRect(x - 1, y - r, 3, r * 2);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 1, y - 1, 3, 3);
}

function postFx(ctx: CanvasRenderingContext2D, fx: TripFx, frame: number, bounce: number, px0: number, py0: number) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  // Mushrooms: the world ripples in slow waves and the colours drift around the wheel.
  if (fx.trip > 0.02) {
    const src = copyOf(ctx), band = 6, amp = 7 * fx.trip;
    for (let y = 0; y < h; y += band) {
      const dx = Math.round(Math.sin(y * 0.018 + frame * 0.045) * amp + Math.sin(y * 0.05 - frame * 0.03) * amp * 0.4);
      ctx.drawImage(src, 0, y, w, band, dx, y, w, band);
    }
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    const hue = (frame * 1.3) % 360;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, `hsla(${hue},90%,55%,${0.35 * fx.trip})`);
    g.addColorStop(0.5, `hsla(${(hue + 120) % 360},90%,55%,${0.3 * fx.trip})`);
    g.addColorStop(1, `hsla(${(hue + 240) % 360},90%,55%,${0.35 * fx.trip})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  // Booze: double vision, a ghost of the screen drifting a few pixels off.
  if (fx.drunk > 0.25) {
    const src = copyOf(ctx), off = Math.round((4 + 6 * Math.sin(frame * 0.05)) * fx.drunk * 3);
    ctx.globalAlpha = 0.28 * fx.drunk;
    ctx.drawImage(src, off, Math.round(off * 0.3));
    ctx.globalAlpha = 1;
  }
  // Herbs: slow smoke drifting across a hazy green world, closing in from the edges.
  if (fx.chill > 0.02) {
    ctx.fillStyle = `rgba(190,220,160,${0.1 * fx.chill})`; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const t = frame * 0.004 + i * 1.7;
      const sx = ((i * 0.37 + t * 0.12) % 1.3 - 0.15) * w, sy = h * (0.2 + 0.6 * ((i * 0.53) % 1)) + Math.sin(t * 2) * 30;
      const r = (90 + 40 * Math.sin(t + i)) * (w / 720);
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, `rgba(230,240,220,${0.22 * fx.chill})`); g.addColorStop(1, "rgba(230,240,220,0)");
      ctx.fillStyle = g; ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
    }
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, "rgba(60,130,50,0)");
    g.addColorStop(1, `rgba(40,100,40,${0.75 * fx.chill})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  // Powder: everything flashes warm and bright on the beat, and you sparkle.
  if (fx.roll > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = `rgba(255,110,210,${(0.06 + 0.2 * bounce) * fx.roll})`;
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(px0, py0, 0, px0, py0, 160 * (w / 720));
    g.addColorStop(0, `rgba(255,220,250,${0.25 * fx.roll})`); g.addColorStop(1, "rgba(255,220,250,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.restore();
    const k = w / 720;
    for (let i = 0; i < 9; i++) {
      const ph = (frame * 0.02 + i * 0.37) % 1;
      if (ph > fx.roll) continue;
      const ang = i * 2.4 + frame * 0.01, dist = (26 + (i * 13) % 50) * k;
      const r = Math.round((3 + 5 * Math.sin(ph * Math.PI)) * k);
      sparkle(ctx, Math.round(px0 + Math.cos(ang) * dist), Math.round(py0 + Math.sin(ang) * dist * 0.7 - ph * 20 * k), r, ["#80e0ff", "#ff9ae0", "#fff2a0"][i % 3]);
    }
  }
}

// ─── frame ──────────────────────────────────────────────────

export function drawFrame(ctx: CanvasRenderingContext2D, data: RenderData, anim: AnimState) {
  if (!data.paused) anim.frame++;
  const map = data.map;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#0a0810";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (!map) return;

  const rows = map.length, cols = map[0].length;
  const th = themeFor(data.venueKey);
  const info = mapInfo(map);
  const frame = anim.frame;
  const beatPhase = (frame % BEAT) / BEAT;
  const beat = Math.floor(frame / BEAT);
  const shows = info.regions.map((_, i) => showAt(data, i));
  const liveAt = shows.map(sh => isLive(sh.phase));
  const headAt = shows.map((sh, i) => liveAt[i] && !!sh.phase && !!sh.phase.isHeadliner);
  const densAt = shows.map(sh => crowdDensity(sh.phase, sh.progress));
  const active = liveAt.length ? liveAt.some(Boolean) : isLive(data.phase);

  const snap = anim.venueKey !== data.venueKey;
  if (snap) { anim.venueKey = data.venueKey; anim.actors = {}; anim.particles = []; anim.msgQueue = []; anim.msgText = null; }

  const player = track(anim, "p", data.playerPos.x, data.playerPos.y, anim.lastDir);
  const VW = Math.round(ctx.canvas.width / SCALE), VH = Math.round(ctx.canvas.height / SCALE), MW = cols * N, MH = rows * N;
  const tcx = MW <= VW ? (MW - VW) / 2 : Math.max(0, Math.min(MW - VW, player.x + 8 - VW / 2));
  const tcy = MH <= VH ? (MH - VH) / 2 : Math.max(0, Math.min(MH - VH, player.y + 8 - VH / 2));
  if (snap) { anim.cam.x = tcx; anim.cam.y = tcy; }
  anim.cam.x += (tcx - anim.cam.x) * 0.2;
  anim.cam.y += (tcy - anim.cam.y) * 0.2;
  const fx = data.fx;
  const dk = fx ? fx.drunk : 0;
  const camX = Math.round(anim.cam.x + Math.sin(frame * 0.031) * 7 * dk), camY = Math.round(anim.cam.y + Math.sin(frame * 0.023 + 1) * 3 * dk);
  ctx.setTransform(SCALE, 0, 0, SCALE, -camX * SCALE, -camY * SCALE);

  const x0 = Math.max(0, Math.floor(camX / N)), x1 = Math.min(cols - 1, Math.floor((camX + VW) / N));
  const y0 = Math.max(0, Math.floor(camY / N)), y1 = Math.min(rows - 1, Math.floor((camY + VH) / N));

  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const t = map[y][x];
    const front = t === T.STAGE && (y + 1 >= rows || map[y + 1][x] !== T.STAGE);
    ctx.drawImage(tileCanvas(th, t, Math.floor(hash(x, y, 0) * 4), front), x * N, y * N);
  }

  info.regions.forEach((r, i) => drawStage(ctx, r, liveAt[i], headAt[i], frame, beatPhase));
  if (data.spots) data.spots.forEach(sp => drawSpotSprite(ctx, sp, th, frame));

  const occupied: Record<string, boolean> = {};
  occupied[data.playerPos.x + "," + data.playerPos.y] = true;
  data.guards.forEach(g => { occupied[g.x + "," + g.y] = true; });
  data.wooks.forEach(w => { occupied[w.x + "," + w.y] = true; });
  data.dealers.forEach(d => { occupied[d.x + "," + d.y] = true; });
  if (data.mentor) occupied[data.mentor.x + "," + data.mentor.y] = true;

  const bounce = Math.max(0, 1 - beatPhase * 2.5);
  for (const f of info.fans) {
    if (f.s1 > (densAt[f.stage] ?? 0.45) || occupied[f.tx + "," + f.ty]) continue;
    const live = !!liveAt[f.stage], headliner = !!headAt[f.stage];
    if (f.x < camX - N || f.x > camX + VW || f.y < camY - N || f.y > camY + VH) continue;
    let pose: Pose = f.dir;
    let fr = 0;
    let oy = 0;
    if (live) {
      if (f.dir === "up" && (beat + Math.floor(f.s2 * 4)) % 4 < (headliner ? 3 : 1)) pose = "cheer";
      if (f.s3 < (headliner ? 0.75 : 0.4)) oy = -Math.round(bounce * 3);
    } else if ((Math.floor(frame / 50) + Math.floor(f.s2 * 13)) % 11 === 0) fr = 1;
    ctx.drawImage(sprite(f.look, pose, fr), f.x, f.y + oy);
  }

  if (data.dawn !== undefined) {
    // Deep blue night that warms into a pink-orange sunrise as the clock runs out.
    const d = Math.max(0, Math.min(1, data.dawn || 0));
    const mix = (a: number, b: number) => Math.round(a + (b - a) * d);
    ctx.fillStyle = `rgba(${mix(14, 120)},${mix(10, 60)},${mix(48, 70)},${(0.5 - 0.32 * d).toFixed(3)})`;
  } else ctx.fillStyle = indoor(th) ? `rgba(14,8,40,${active ? 0.52 : 0.4})` : `rgba(18,12,56,${active ? 0.42 : 0.3})`;
  ctx.fillRect(camX - 1, camY - 1, VW + 2, VH + 2);

  // The heady zone: a gold floor with a bright edge, so it's obvious where standing still earns Heady.
  if (data.zone && !data.attract) {
    const grid = data.zone.grid;
    const pulse = 0.5 + 0.5 * Math.sin(frame * 0.1 + beatPhase * 3);
    const inside = (xx: number, yy: number) => xx >= 0 && yy >= 0 && yy < rows && xx < cols && (grid[yy][xx] > 0 || map[yy][xx] === T.STAGE || map[yy][xx] === T.WALL);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const s = grid[y] && grid[y][x];
      if (!s || map[y][x] === T.STAGE || map[y][x] === T.WALL) continue;
      ctx.fillStyle = `rgba(255,208,64,${active ? 0.1 + 0.15 * s + 0.05 * pulse : 0.03 + 0.05 * s})`;
      ctx.fillRect(x * N, y * N, N, N);
      ctx.fillStyle = `rgba(255,226,120,${active ? 0.7 + 0.2 * pulse : 0.3})`;
      if (!inside(x, y - 1)) ctx.fillRect(x * N, y * N, N, 1);
      if (!inside(x, y + 1)) ctx.fillRect(x * N, y * N + N - 1, N, 1);
      if (!inside(x - 1, y)) ctx.fillRect(x * N, y * N, 1, N);
      if (!inside(x + 1, y)) ctx.fillRect(x * N + N - 1, y * N, 1, N);
    }
  }

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  info.regions.forEach((r, i) => {
    const cx = (r.x0 + r.x1 + 1) * N / 2, fy = (r.y1 + 1) * N + 18;
    glow(ctx, cx, fy, 70, liveAt[i] ? "#ff8c30" : "#4060c0", liveAt[i] ? 0.14 + 0.08 * bounce : 0.08);
    if (liveAt[i]) drawBeams(ctx, r, frame, headAt[i]);
  });
  info.glows.forEach(gl => glow(ctx, gl.x, gl.y, gl.r, gl.color, 0.2));
  if (data.spots) data.spots.forEach(sp => sp.kind === "fire"
    ? glow(ctx, sp.x * N + 8, sp.y * N + 8, 42, "#ff8a30", 0.3 + 0.08 * Math.sin(frame * 0.3 + sp.y) + 0.05 * Math.sin(frame * 0.71))
    : glow(ctx, sp.x * N + 8, sp.y * N + 10, 30, sp.color, 0.16 + 0.04 * Math.sin(frame * 0.05 + sp.x)));
  if (data.dawn !== undefined && data.dawn > 0.3) glow(ctx, camX + VW / 2, camY - 20, VW * 0.9, "#ff9a50", ((data.dawn || 0) - 0.3) * 0.35);
  data.dealers.forEach(d => glow(ctx, d.x * N + 8, d.y * N + 8, 14, "#b050ff", 0.18 + 0.08 * Math.sin(frame * 0.08)));
  ctx.restore();

  data.coneSet.forEach(k => {
    const parts = k.split(",");
    const cx = +parts[0], cy = +parts[1];
    if (cx < x0 || cx > x1 || cy < y0 || cy > y1) return;
    if (fx && fx.trip > 0) {
      // Tripping: the cones melt in and out, so security is harder to read.
      const vis = 1 - fx.trip * (0.55 + 0.45 * Math.sin(frame * 0.07 + cx * 0.9 + cy * 0.6));
      if (vis < 0.15) return;
      ctx.globalAlpha = vis;
    }
    ctx.fillStyle = "rgba(255,70,60,0.24)";
    ctx.fillRect(cx * N, cy * N, N, N);
    ctx.fillStyle = "rgba(255,220,160,0.08)";
    ctx.fillRect(cx * N + 1, cy * N + 1, N - 2, N - 2);
    ctx.globalAlpha = 1;
  });

  const draws: { a: Actor; look: Look; bob: number; pose?: Pose }[] = [];
  data.guards.forEach(g => draws.push({ a: track(anim, "g" + g.id, g.x, g.y, g.dir), look: GUARD_LOOK, bob: 0 }));
  data.wooks.forEach(w => draws.push({ a: track(anim, "w" + w.id, w.x, w.y), look: WOOK_LOOK, bob: Math.round(Math.sin(frame * 0.12 + w.id) * 0.8) }));
  data.dealers.forEach(d => draws.push({ a: track(anim, "d" + d.id, d.x, d.y), look: DEALER_LOOK, bob: 0 }));
  if (data.mentor) draws.push({ a: track(anim, "mentor", data.mentor.x, data.mentor.y), look: MENTOR_LOOK, bob: 0 });
  const dancing = !!data.playerDancing && !player.moving;
  draws.push({
    a: player, look: wornLook(data.avatarId, data.outfit),
    bob: dancing ? -Math.round(Math.max(0, 1 - beatPhase * 2.5) * 3) : 0,
    pose: dancing ? (beat % 2 === 0 ? "cheer" : "up") : undefined,
  });
  draws.sort((p, q) => p.a.y - q.a.y);
  draws.forEach(d => drawActor(ctx, d.a, d.look, d.bob, d.pose));

  // In a packed crowd the player blends in, so mark them with a small bouncing pointer.
  const underPlayer = map[data.playerPos.y] ? map[data.playerPos.y][data.playerPos.x] : -1;
  if (underPlayer === T.CROWD || underPlayer === T.STAGE) {
    const mx = Math.round(player.x) + 5, my = Math.round(player.y) - 10 - Math.round(Math.abs(Math.sin(frame * 0.1)) * 2);
    px(ctx, OUT, mx, my, 7, 1); px(ctx, OUT, mx + 1, my + 1, 5, 1); px(ctx, OUT, mx + 2, my + 2, 3, 1); px(ctx, OUT, mx + 3, my + 3, 1, 1);
    px(ctx, "#f8f8f0", mx + 1, my - 1, 5, 1); px(ctx, "#f8f8f0", mx + 1, my, 5, 1); px(ctx, "#f8f8f0", mx + 2, my + 1, 3, 1); px(ctx, "#f8f8f0", mx + 3, my + 2, 1, 1);
    px(ctx, OUT, mx, my - 2, 7, 1); px(ctx, OUT, mx, my - 1, 1, 2); px(ctx, OUT, mx + 6, my - 1, 1, 2);
  }

  const hop = Math.round(Math.abs(Math.sin(frame * 0.09)) * 3);
  data.targets.forEach(t => {
    const ax = t.x * N + 4, ay = t.y * N - 15 - hop;
    px(ctx, OUT, ax, ay, 9, 4); px(ctx, OUT, ax + 1, ay + 4, 7, 1); px(ctx, OUT, ax + 2, ay + 5, 5, 1);
    px(ctx, OUT, ax + 3, ay + 6, 3, 1); px(ctx, OUT, ax + 4, ay + 7, 1, 1);
    px(ctx, "#ffd84a", ax + 1, ay + 1, 7, 2); px(ctx, "#ffd84a", ax + 2, ay + 3, 5, 1);
    px(ctx, "#ffd84a", ax + 3, ay + 4, 3, 1); px(ctx, "#ffd84a", ax + 4, ay + 5, 1, 1);
    px(ctx, "#fff6c0", ax + 1, ay + 1, 3, 1);
  });

  if (fx && fx.roll > 0.05 && !data.paused && Math.random() < fx.roll * 0.6) {
    anim.particles.push({
      x: player.x + 8 + (Math.random() - 0.5) * 22, y: player.y + 2 + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 0.4, vy: -(0.2 + Math.random() * 0.5), life: 0.8,
      color: ["#ffffff", "#80e0ff", "#ff9ae0", "#fff2a0"][Math.floor(Math.random() * 4)],
    });
  }
  if (active && !data.paused) {
    info.regions.forEach((r, i) => {
      if (liveAt[i] && Math.random() < (headAt[i] ? 0.45 : 0.15)) {
        anim.particles.push({
          x: r.x0 * N + Math.random() * (r.x1 - r.x0 + 1) * N, y: r.y0 * N - 2,
          vx: (Math.random() - 0.5) * 0.7, vy: -(0.6 + Math.random() * 0.8), life: 1,
          color: LED[Math.floor(Math.random() * LED.length)],
        });
      }
    });
  }
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = anim.particles.length - 1; i >= 0; i--) {
    const p = anim.particles[i];
    if (!data.paused) { p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.life -= 0.012; }
    if (p.life <= 0 || anim.particles.length > 160) { anim.particles.splice(i, 1); continue; }
    ctx.globalAlpha = p.life;
    px(ctx, p.color, Math.round(p.x), Math.round(p.y));
  }
  ctx.restore();

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (fx) postFx(ctx, fx, frame, bounce, (player.x + 8 - camX) * SCALE, (player.y + 6 - camY) * SCALE);
  if (data.attract) return;
  if (data.spots) drawSpotLabels(ctx, data.spots, camX, camY, frame);
  if (data.stages) drawSpotLabels(ctx, info.regions.map((r, i): RenderSpot => ({
    x: (r.x0 + r.x1) / 2, y: r.y0, kind: "sign", label: data.stages && data.stages[i] ? data.stages[i].name : "", color: liveAt[i] ? "#ffd84a" : "#8090c0",
  })), camX, camY, frame);
  drawBubbles(ctx, data, anim, camX, camY);
  drawBanner(ctx, data, anim);
  drawHud(ctx, data, anim, (player.y + 8 - camY) * SCALE);
}
