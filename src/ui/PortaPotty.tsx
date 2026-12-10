import { useEffect, useRef, useState } from "react";
import { characterSprite } from "../pixel/renderer";

// The bathroom minigame: wait in line, survive the door reveal, then aim and hold your breath.

export interface PortaResult {
  relieved: number;
  minutes: number;
  vibeDelta: number;
  summary: string;
}

/** How you handle a porta-john: standing (the aiming game), sitting (an easier aim, but it takes longer and the seat is a gamble), or a mix of both per visit. */
export type BathroomStyle = "stand" | "sit" | "mix";

interface Props {
  style?: BathroomStyle;
  bladder: number;
  wobble: number;
  buzz: string;
  indoor: boolean;
  avatarId: string;
  touch: boolean;
  onSfx: (name: "gasp" | "bang") => void;
  onDone: (r: PortaResult) => void;
}

const W = 240, H = 176, S = 3;
// HUD is drawn in logical units scaled by k so text stays readable when the canvas is shrunk on a phone.
// CW/CH are the logical HUD width/height for the current frame.
let CW = W * S, CH = H * S;
const BOWL = { x: 120, y: 100, rx: 30, ry: 17 };

interface Cond { id: string; weight: number; intro: string; breath: number; flies: number; dark: boolean; vibe: number; }
const CONDITIONS: Cond[] = [
  { id: "pristine", weight: 1, intro: "It's... clean? Spotless, even. Is this a trap?", breath: 0.5, flies: 1, dark: false, vibe: 10 },
  { id: "no_tp", weight: 3, intro: "Out of toilet paper. Of course it is.", breath: 1, flies: 3, dark: false, vibe: -3 },
  { id: "dark", weight: 2, intro: "The light's busted. You're aiming by feel.", breath: 1, flies: 3, dark: true, vibe: 0 },
  { id: "flies", weight: 3, intro: "A fly squadron has claimed this unit. They do not want you here.", breath: 1.3, flies: 10, dark: false, vibe: -2 },
  { id: "hot", weight: 3, intro: "It's 105 degrees in here. The air has texture.", breath: 1.7, flies: 4, dark: false, vibe: -2 },
];

const LINE_QUIPS = [
  "Bro in there has been gone since the opener.",
  "The guy ahead of you is doing the pee-pee dance. Respect.",
  "You hear a muffled \"oh NO\" from inside.",
  "Someone ahead offers you a gummy. You politely decline.",
  "A door swings open. The smell arrives three seconds before the person does.",
  "The girl behind you is narrating the wait to her phone.",
];

const GRAFFITI = ["FYSH '97", "WOOK WAS HERE", "DUSTY <3", "NO TP. GOOD LUCK", "HOLD YOUR BREATH", "1, 2, 3... BREATHE"];

interface Fly { ph: number; sp: number; r: number; }
interface Splash { x: number; y: number; vx: number; vy: number; life: number; }

interface St {
  phase: "line" | "enter" | "inside" | "result";
  t: number; phaseT: number;
  queue: number[]; waited: number; quip: string; cut: boolean; doorOpen: number;
  cond: Cond; flies: Fly[];
  ax: number; ay: number; vx: number; vy: number; holding: boolean;
  relief: number; need: number; breath: number; gasps: number; mess: number;
  shake: number; flash: number; bangs: number[]; bangText: number;
  splashes: Splash[]; wobble: number; result: PortaResult | null;
  events: ("gasp" | "bang")[];
  mode: "stand" | "sit"; hover: boolean;
  finger: { x: number; y: number } | null;
}

function pickCondition(): Cond {
  const total = CONDITIONS.reduce((n, c) => n + c.weight, 0);
  let r = Math.random() * total;
  for (const c of CONDITIONS) { r -= c.weight; if (r <= 0) return c; }
  return CONDITIONS[0];
}

function createState(bladder: number, wobble: number, style: BathroomStyle): St {
  const cond = pickCondition();
  const mode: "stand" | "sit" = style === "mix" ? (Math.random() < 0.5 ? "stand" : "sit") : style;
  // Sitting steadies your aim, but it takes longer, and a damp seat means hovering (which is not steady at all).
  const hover = mode === "sit" && cond.id !== "pristine" && Math.random() < 0.4;
  wobble = mode === "sit" ? wobble * (hover ? 0.95 : 0.5) : wobble;
  const n = 2 + Math.floor(Math.random() * 3);
  const queue: number[] = [];
  for (let i = 0; i < n; i++) queue.push(Math.floor(Math.random() * 40));
  const flies: Fly[] = [];
  for (let i = 0; i < cond.flies; i++) flies.push({ ph: Math.random() * 6.28, sp: 0.04 + Math.random() * 0.06, r: 10 + Math.random() * 40 });
  return {
    phase: "line", t: 0, phaseT: 0,
    queue, waited: 0, quip: "You join the line. It is not moving.", cut: false, doorOpen: 0,
    cond, flies,
    ax: BOWL.x, ay: BOWL.y, vx: 0, vy: 0, holding: false,
    relief: 0, need: (70 + bladder * 1.6) * (mode === "sit" ? 1.3 : 1), breath: 100, gasps: 0, mess: 0,
    shake: 0, flash: 0, bangs: Math.random() < 0.7 ? [120 + Math.floor(Math.random() * 120)] : [], bangText: 0,
    splashes: [], wobble, result: null, events: [], mode, hover, finger: null,
  };
}

function finish(st: St, bailed: boolean) {
  const relieved = bailed ? Math.min(1, st.relief) : 1;
  const minutes = st.waited + (st.mode === "sit" ? 5 : 3);
  const vibeDelta = st.cond.vibe + (bailed ? -5 : 8) - st.gasps * 8 - Math.round(st.mess * 0.3) - (st.cut ? 10 : 0);
  let rating: string;
  if (bailed) rating = "You bailed. The bladder remembers.";
  else if (st.mode === "sit" && st.hover) rating = st.mess < 8 ? "You hovered the whole time and hit nothing but bowl. Thighs of steel." : "Hovering is a skill. This was a learning experience.";
  else if (st.mode === "sit") rating = st.mess < 8 ? "Sat down, sorted, gone. Calm as a monk." : "Sitting doesn't fix everything, but you made it.";
  else if (st.mess < 8 && st.gasps === 0) rating = "Flawless. In and out like a ghost.";
  else if (st.mess < 8) rating = "Perfect aim, but you breathed in. You'll never be the same.";
  else if (st.mess < 40) rating = "A little splash. Nobody needs to know.";
  else rating = "Splash zone. You left it worse than you found it.";
  st.result = { relieved, minutes, vibeDelta, summary: rating };
  st.phase = "result"; st.phaseT = 0;
}

function step(st: St, keys: Record<string, boolean>) {
  st.t++; st.phaseT++;
  if (st.shake > 0) st.shake--;
  if (st.flash > 0) st.flash--;
  if (st.bangText > 0) st.bangText--;
  if (st.doorOpen > 0) st.doorOpen--;

  if (st.phase === "line") {
    if (st.queue.length && st.phaseT % 80 === 0) {
      st.queue.shift(); st.waited += 2; st.doorOpen = 24;
      st.quip = LINE_QUIPS[Math.floor(Math.random() * LINE_QUIPS.length)];
    }
    if (!st.queue.length && st.doorOpen === 0 && st.phaseT > 30) { st.phase = "enter"; st.phaseT = 0; }
    return;
  }

  if (st.phase !== "inside") return;
  const L = keys.ArrowLeft || keys.a, R = keys.ArrowRight || keys.d, U = keys.ArrowUp || keys.w, D = keys.ArrowDown || keys.s;
  st.vx += ((Math.random() - 0.5) * 0.4 + Math.sin(st.t * 0.035) * 0.09) * st.wobble;
  st.vy += ((Math.random() - 0.5) * 0.28 + Math.cos(st.t * 0.027) * 0.06) * st.wobble;
  st.vx *= 0.92; st.vy *= 0.92;
  st.ax = Math.max(14, Math.min(W - 14, st.ax + st.vx + (R ? 1.3 : 0) - (L ? 1.3 : 0)));
  st.ay = Math.max(46, Math.min(H - 20, st.ay + st.vy + (D ? 1 : 0) - (U ? 1 : 0)));
  if (st.finger) {
    // The aim follows your finger, but less firmly the more impaired you are.
    const pull = 0.07 / Math.max(0.5, st.wobble);
    st.ax += (st.finger.x - st.ax) * pull; st.ay += (st.finger.y - st.ay) * pull;
  }
  st.holding = !!keys[" "];
  if (st.holding) {
    const dx = (st.ax - BOWL.x) / BOWL.rx, dy = (st.ay - BOWL.y) / BOWL.ry;
    if (dx * dx + dy * dy <= 1.35) st.relief = Math.min(1, st.relief + 1 / st.need);
    else {
      st.mess += 0.4;
      if (st.t % 2 === 0) st.splashes.push({ x: st.ax, y: st.ay, vx: (Math.random() - 0.5) * 2.4, vy: -Math.random() * 1.8, life: 1 });
    }
  }
  st.breath -= 0.12 * st.cond.breath;
  if (st.breath <= 0) { st.gasps++; st.breath = 60; st.flash = 26; st.shake = 18; st.events.push("gasp"); }
  if (st.bangs.length && st.phaseT === st.bangs[0]) {
    st.bangs.shift(); st.shake = 30; st.bangText = 90; st.events.push("bang");
    st.vx += (Math.random() - 0.5) * 6; st.vy += (Math.random() - 0.5) * 4;
  }
  for (let i = st.splashes.length - 1; i >= 0; i--) {
    const p = st.splashes[i];
    p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life -= 0.04;
    if (p.life <= 0) st.splashes.splice(i, 1);
  }
  if (st.relief >= 1) finish(st, false);
}

// ─── drawing (native resolution) ───────────────────────────

function px(g: CanvasRenderingContext2D, c: string, x: number, y: number, w = 1, h = 1) { g.fillStyle = c; g.fillRect(x, y, w, h); }

function drawBooth(g: CanvasRenderingContext2D, x: number, y: number, indoor: boolean, open: boolean) {
  if (indoor) {
    px(g, "#4a2a14", x, y, 26, 38); px(g, "#a0683a", x + 2, y + 2, 22, 36);
    if (open) px(g, "#120a06", x + 2, y + 2, 22, 36);
    else { px(g, "#f0f0f0", x + 9, y + 7, 8, 5); px(g, "#3a6ad0", x + 11, y + 9, 4, 1); px(g, "#f0c030", x + 20, y + 20, 2, 2); }
    return;
  }
  px(g, "#102040", x, y, 26, 40); px(g, "#2050a0", x + 1, y + 1, 24, 5); px(g, "#3070c0", x + 1, y + 6, 24, 33);
  if (open) { px(g, "#06080c", x + 4, y + 9, 18, 30); px(g, "#4a3a20", x + 8, y + 30, 10, 6); }
  else { px(g, "#4888d8", x + 4, y + 9, 18, 30); px(g, "#f0e060", x + 11, y + 13, 4, 4); px(g, "#4888d8", x + 13, y + 13, 2, 2); px(g, "#102040", x + 19, y + 24, 2, 2); }
}

function drawLine(g: CanvasRenderingContext2D, st: St, indoor: boolean, avatarId: string) {
  if (indoor) {
    px(g, "#8c6440", 0, 0, W, H);
    for (let y = 0; y < H; y += 6) px(g, "#7a5636", 0, y, W, 1);
    px(g, "#a04838", 0, 0, W, 52);
    for (let y = 0; y < 52; y += 6) { px(g, "#5e2a20", 0, y + 5, W, 1); for (let x = (y / 6) % 2 ? 0 : 6; x < W; x += 12) px(g, "#5e2a20", x, y, 1, 5); }
  } else {
    px(g, "#7cc45c", 0, 0, W, H);
    for (let i = 0; i < 60; i++) px(g, "#4e9a3c", (i * 53) % W, (i * 37) % H, 2, 1);
  }
  [62, 107, 152].forEach((x, i) => drawBooth(g, x, 8, indoor, i === 1 && st.doorOpen > 0));
  [[75, 60], [75, 76], [165, 60]].forEach(([x, y], i) => g.drawImage(characterSprite("fan", 30 + i, "up", 0), x, y));
  const bob = Math.floor(st.t / 20) % 2;
  st.queue.forEach((id, i) => g.drawImage(characterSprite("fan", id, "up", (i + bob) % 2), 112, 52 + i * 17));
  g.drawImage(characterSprite("avatar", avatarId, "up", bob ? 1 : 0), 112, 52 + st.queue.length * 17);
}

function drawInside(g: CanvasRenderingContext2D, st: St, indoor: boolean) {
  const wall = indoor ? "#c8c8b4" : "#2f6fbf", wallDark = indoor ? "#8a8a74" : "#255aa0";
  px(g, wall, 0, 0, W, H);
  if (indoor) {
    for (let y = 0; y < H; y += 12) px(g, wallDark, 0, y, W, 1);
    for (let x = 0; x < W; x += 12) px(g, wallDark, x, 0, 1, H);
    px(g, "#a89a5a", 30, 20, 9, 5); px(g, "#8a7a4a", 196, 52, 6, 9);
  } else {
    for (let x = 18; x < W; x += 26) px(g, wallDark, x, 0, 2, H);
    for (let x = 60; x < 180; x += 10) px(g, "#123a70", x, 6, 6, 2);
    px(g, "#f8f0c0", 116, 0, 8, 3);
  }
  px(g, indoor ? "#6a6a5a" : "#1e4f8f", 0, 140, W, H - 140);
  g.fillStyle = "rgba(200,176,64,0.45)";
  g.beginPath(); g.ellipse(70 + (st.t % 2), 158, 26, 6, 0, 0, Math.PI * 2); g.fill();

  // TP holder
  px(g, "#909098", 204, 74, 18, 3);
  if (st.cond.id === "no_tp") px(g, "#a07040", 208, 77, 10, 8);
  else { px(g, "#f4f4ec", 205, 77, 16, 12); px(g, "#d8d8d0", 205, 87, 16, 2); }

  // Toilet
  g.fillStyle = indoor ? "#e8e8e0" : "#2a5aa0";
  g.beginPath(); g.ellipse(BOWL.x, BOWL.y, BOWL.rx + 14, BOWL.ry + 10, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = indoor ? "#b8b8b0" : "#1c4488";
  g.beginPath(); g.ellipse(BOWL.x, BOWL.y + 3, BOWL.rx + 14, BOWL.ry + 10, 0, 0, Math.PI); g.fill();
  g.fillStyle = "#05060a";
  g.beginPath(); g.ellipse(BOWL.x, BOWL.y, BOWL.rx, BOWL.ry, 0, 0, Math.PI * 2); g.fill();
  if (st.cond.id !== "pristine") {
    px(g, "#7a5a20", BOWL.x - 38, BOWL.y - 4, 4, 3); px(g, "#c8a830", BOWL.x + 34, BOWL.y + 2, 5, 2);
    px(g, "#7a5a20", BOWL.x + 10, BOWL.y - 24, 3, 2); px(g, "#c8a830", BOWL.x - 20, BOWL.y + 21, 6, 2);
  }

  // Stink lines
  if (st.cond.id !== "pristine") {
    for (let k = 0; k < 3; k++) {
      for (let y = BOWL.y - 6; y > 40; y -= 2) {
        const x = BOWL.x - 16 + k * 16 + Math.round(Math.sin(st.t * 0.08 + y * 0.18 + k) * 3);
        px(g, (y + st.t) % 8 < 5 ? "#8ac850" : "#6aa040", x, y);
      }
    }
  }

  // Splashes
  st.splashes.forEach(p => px(g, "#f0d840", Math.round(p.x), Math.round(p.y), 2, 2));

  // Stream and aim
  if (st.phase === "inside") {
    if (st.holding) {
      const sx = W / 2, sy = H;
      for (let i = 0; i < 26; i++) {
        const f = i / 26;
        if ((i + Math.floor(st.t / 2)) % 3 === 0) continue;
        const x = sx + (st.ax - sx) * f + Math.sin(f * 3 + st.t * 0.3) * 1.5;
        const y = sy + (st.ay - sy) * f - Math.sin(f * Math.PI) * 18;
        px(g, "#f0d840", Math.round(x), Math.round(y), 2, 2);
      }
    }
    px(g, "#fff070", Math.round(st.ax) - 4, Math.round(st.ay), 3, 1); px(g, "#fff070", Math.round(st.ax) + 2, Math.round(st.ay), 3, 1);
    px(g, "#fff070", Math.round(st.ax), Math.round(st.ay) - 4, 1, 3); px(g, "#fff070", Math.round(st.ax), Math.round(st.ay) + 2, 1, 3);
  }

  // Flies
  st.flies.forEach((f, i) => {
    const x = BOWL.x + Math.cos(st.t * f.sp + f.ph) * f.r + Math.sin(st.t * 0.21 + i) * 4;
    const y = BOWL.y - 20 + Math.sin(st.t * f.sp * 1.7 + f.ph) * (f.r * 0.5);
    px(g, "#101010", Math.round(x), Math.round(y), 2, 2);
    if ((st.t + i) % 4 < 2) px(g, "#c8d0d8", Math.round(x) - 1, Math.round(y) - 1);
  });

  if (st.cond.dark) {
    g.fillStyle = "rgba(0,0,0,0.88)";
    g.beginPath(); g.rect(0, 0, W, H); g.arc(st.ax, st.ay, 26, 0, Math.PI * 2, true); g.fill();
  }
  if (st.flash > 0) { g.fillStyle = `rgba(120,200,60,${(st.flash / 26 * 0.55).toFixed(2)})`; g.fillRect(0, 0, W, H); }
}

// ─── screen-space HUD ──────────────────────────────────────

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = "#283040"; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#f8f8f0"; ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  ctx.strokeStyle = "#6878a0"; ctx.lineWidth = 2; ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = []; let cur = "";
  for (const w of text.split(" ")) {
    const next = cur ? cur + " " + w : w;
    if (ctx.measureText(next).width > maxW && cur) { out.push(cur); cur = w; } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

function textBox(ctx: CanvasRenderingContext2D, text: string, y: number, fromBottom = false) {
  ctx.font = "12px 'Press Start 2P', monospace";
  const lines = wrap(ctx, text, CW - 70);
  const h = 34 + lines.length * 24;
  const top = fromBottom ? y - h : y;
  box(ctx, 10, top, CW - 20, h);
  ctx.fillStyle = "#202028"; ctx.textBaseline = "alphabetic";
  lines.forEach((ln, i) => ctx.fillText(ln, 32, top + 32 + i * 24));
}

function bar(ctx: CanvasRenderingContext2D, label: string, v: number, color: string, x: number, y: number) {
  ctx.font = "10px 'Press Start 2P', monospace"; ctx.fillStyle = "#f8f8f0"; ctx.textBaseline = "top";
  ctx.fillText(label, x, y);
  ctx.fillStyle = "#101018"; ctx.fillRect(x + 84, y - 2, 150, 14);
  ctx.fillStyle = color; ctx.fillRect(x + 86, y, Math.max(0, Math.min(1, v)) * 146, 10);
}

function hint(ctx: CanvasRenderingContext2D, text: string) {
  ctx.font = "10px 'Press Start 2P', monospace"; ctx.textBaseline = "alphabetic";
  const w = ctx.measureText(text).width + 24;
  ctx.fillStyle = "rgba(10,8,20,0.8)"; ctx.fillRect((CW - w) / 2, CH - 34, w, 26);
  ctx.fillStyle = "#f8f8f0"; ctx.fillText(text, (CW - w) / 2 + 12, CH - 16);
}

function centered(ctx: CanvasRenderingContext2D, text: string, y: number) {
  ctx.fillText(text, Math.max(8, (CW - ctx.measureText(text).width) / 2), y);
}

const GRAFFITI_SPOTS = [[40, 250, -0.18, "#202020"], [560, 210, 0.12, "#c02040"], [70, 400, 0.08, "#1a6a20"], [600, 330, -0.1, "#202020"], [520, 120, 0.06, "#6a20a0"]] as const;

function drawGraffiti(ctx: CanvasRenderingContext2D, st: St) {
  if (st.cond.dark) return;
  ctx.font = "9px 'Press Start 2P', monospace";
  ctx.textBaseline = "middle";
  GRAFFITI_SPOTS.forEach(([x, y, rot, col], i) => {
    const label = GRAFFITI[i % GRAFFITI.length];
    const tx = Math.min(x * CW / (W * S), CW - ctx.measureText(label).width - 10);
    ctx.save();
    ctx.translate(Math.max(6, tx), y * CH / (H * S)); ctx.rotate(rot);
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.75;
    ctx.fillText(label, 0, 0);
    ctx.restore();
  });
}

function drawHud(ctx: CanvasRenderingContext2D, st: St, indoor: boolean, buzz: string, touch: boolean) {
  if (st.phase !== "line") drawGraffiti(ctx, st);
  const place = indoor ? "THE BATHROOM LINE" : "THE PORTA-JOHN LINE";
  if (st.phase === "line") {
    ctx.font = "11px 'Press Start 2P', monospace";
    const title = `${place}: ${st.queue.length} AHEAD`;
    box(ctx, 10, 10, Math.min(CW - 20, ctx.measureText(title).width + 34), 40);
    ctx.fillStyle = "#202028"; ctx.textBaseline = "middle";
    ctx.fillText(title, 26, 30);
    textBox(ctx, st.quip, CH - (touch ? 12 : 44), true);
    if (!touch) hint(ctx, "[C] CUT THE LINE   [ESC] BAIL");
    return;
  }
  if (st.phase === "enter") {
    textBox(ctx, `The door creaks open... ${st.cond.intro}${st.mode === "sit" ? (st.hover ? " The seat is damp. You hover." : " You sit. Dignity intact.") : ""}`, 10);
    hint(ctx, touch ? "TAP TO STEP INSIDE" : "[SPACE] STEP INSIDE");
    return;
  }
  if (st.phase === "inside") {
    ctx.fillStyle = "rgba(10,8,20,0.75)"; ctx.fillRect(10, 10, 254, 70);
    bar(ctx, "RELIEF", st.relief, "#f0d840", 20, 18);
    bar(ctx, "BREATH", st.breath / 100, st.breath < 25 ? "#ff5050" : "#60c8f0", 20, 38);
    bar(ctx, "MESS", st.mess / 60, "#a0783a", 20, 58);
    const narrow = CW < 560;
    const bx = narrow ? 10 : CW - 190, by = narrow ? 84 : 10;
    ctx.fillStyle = "rgba(10,8,20,0.75)"; ctx.fillRect(bx, by, 180, 30);
    ctx.font = "10px 'Press Start 2P', monospace"; ctx.fillStyle = buzz === "Sober" ? "#a0f0a0" : buzz === "Buzzed" ? "#f0e080" : buzz === "Drunk" ? "#ffa050" : "#ff70f0";
    ctx.textBaseline = "middle"; ctx.fillText(`YOU: ${buzz.toUpperCase()}`, bx + 12, by + 16);
    if (st.flash > 0) {
      ctx.font = "16px 'Press Start 2P', monospace"; ctx.fillStyle = "#c8ff80"; ctx.textBaseline = "middle";
      centered(ctx, "*GASP*", CH / 2 - 100);
      centered(ctx, "YOU BREATHED IN.", CH / 2 - 76);
    }
    if (st.bangText > 0) {
      ctx.font = "14px 'Press Start 2P', monospace"; ctx.fillStyle = "#ff6060"; ctx.textBaseline = "middle";
      centered(ctx, "BANG BANG BANG", CH / 2 - 30);
      centered(ctx, "\"HURRY UP IN THERE!\"", CH / 2 - 6);
    }
    hint(ctx, touch ? "HOLD YOUR FINGER ON THE BOWL" : "HOLD [SPACE] TO GO   [ARROWS] AIM   [ESC] BAIL");
    return;
  }
  if (st.result) {
    const r = st.result;
    const lines = [
      r.summary,
      `Time: ${r.minutes} min${st.cut ? " (you cut the line)" : ""}`,
      `Gasps: ${st.gasps}   Mess: ${st.mess < 8 ? "clean" : st.mess < 40 ? "a little" : "a lot"}`,
      `Vibe: ${r.vibeDelta >= 0 ? "+" : ""}${r.vibeDelta}`,
    ];
    const margin = CW < 560 ? 14 : 60;
    const inner = CW - margin * 2 - 52;
    ctx.font = "11px 'Press Start 2P', monospace";
    const wrapped = lines.map(ln => wrap(ctx, ln, inner));
    const bodyH = wrapped.reduce((n, w) => n + w.length * 22 + 6, 0);
    const boxH = 70 + bodyH;
    const top = Math.max(10, (CH - 44 - boxH) / 2);
    box(ctx, margin, top, CW - margin * 2, boxH);
    ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#202028";
    ctx.font = "14px 'Press Start 2P', monospace";
    ctx.fillText(indoor ? "BATHROOM REPORT" : "PORTA-JOHN REPORT", margin + 26, top + 40);
    ctx.font = "11px 'Press Start 2P', monospace";
    let y = top + 72;
    wrapped.forEach((parts, i) => {
      parts.forEach(part => { ctx.fillStyle = i === 0 ? "#c02848" : "#202028"; ctx.fillText(part, margin + 26, y); y += 22; });
      y += 6;
    });
    hint(ctx, touch ? "TAP TO GET BACK TO THE SHOW" : "[ENTER] BACK TO THE SHOW");
  }
}

function touchBtn(color: string): React.CSSProperties {
  return { background: "transparent", border: `2px solid ${color}`, color, padding: "12px 18px", fontSize: 10, fontFamily: "'Press Start 2P', monospace", touchAction: "none", userSelect: "none", borderRadius: 6 };
}

export default function PortaPotty({ style = "stand", bladder, wobble, buzz, indoor, avatarId, touch, onSfx, onDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [uiPhase, setUiPhase] = useState<St["phase"]>("line");
  const actRef = useRef<{ cut: () => void; bail: () => void }>({ cut: () => {}, bail: () => {} });
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const sfxRef = useRef(onSfx);
  sfxRef.current = onSfx;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    const buf = document.createElement("canvas");
    buf.width = W; buf.height = H;
    const g = buf.getContext("2d") as CanvasRenderingContext2D;
    const st = createState(bladder, wobble, style);
    const keys: Record<string, boolean> = {};
    let finished = false;

    const down = (e: KeyboardEvent) => {
      if (e.key === " " || e.key.indexOf("Arrow") === 0) e.preventDefault();
      keys[e.key] = true;
      if (st.phase === "line" && (e.key === "c" || e.key === "C") && st.queue.length) {
        st.queue = []; st.cut = true; st.doorOpen = 0;
        st.quip = "You cut the line. A chorus of boos follows you in.";
        st.phase = "enter"; st.phaseT = 0;
      } else if (st.phase === "enter" && (e.key === " " || e.key === "Enter")) {
        st.phase = "inside"; st.phaseT = 0; keys[" "] = false;
      } else if (e.key === "Escape" && (st.phase === "line" || st.phase === "enter" || st.phase === "inside")) {
        finish(st, true);
      } else if (st.phase === "result" && (e.key === "Enter" || e.key === " ") && st.phaseT > 20 && st.result && !finished) {
        finished = true;
        doneRef.current(st.result);
      }
    };
    const up = (e: KeyboardEvent) => { keys[e.key] = false; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);

    // Touch: finger down = go, drag = steer the aim directly; taps advance the door and report screens.
    const toScene = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * W / (r.width || W), y: (e.clientY - r.top) * H / (r.height || H) };
    };
    const pdown = (e: PointerEvent) => {
      e.preventDefault();
      if (st.phase === "enter") { st.phase = "inside"; st.phaseT = 0; return; }
      if (st.phase === "result") { if (st.phaseT > 20 && st.result && !finished) { finished = true; doneRef.current(st.result); } return; }
      if (st.phase !== "inside") return;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* capture is best-effort */ }
      st.finger = toScene(e); keys[" "] = true;
    };
    const pmove = (e: PointerEvent) => {
      if (!st.finger || st.phase !== "inside") return;
      st.finger = toScene(e);
    };
    const pup = () => { st.finger = null; keys[" "] = false; };
    canvas.addEventListener("pointerdown", pdown);
    canvas.addEventListener("pointermove", pmove);
    canvas.addEventListener("pointerup", pup);
    canvas.addEventListener("pointercancel", pup);
    actRef.current = {
      cut: () => down(new KeyboardEvent("keydown", { key: "c" })),
      bail: () => down(new KeyboardEvent("keydown", { key: "Escape" })),
    };
    let lastPhase = st.phase;

    let raf = 0;
    const loop = () => {
      step(st, keys);
      while (st.events.length) sfxRef.current(st.events.shift() as "gasp" | "bang");
      if (st.phase === "line") drawLine(g, st, indoor, avatarId); else drawInside(g, st, indoor);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W * S, H * S);
      const sx = st.shake ? Math.round((Math.random() - 0.5) * 10) : 0, sy = st.shake ? Math.round((Math.random() - 0.5) * 10) : 0;
      ctx.drawImage(buf, 0, 0, W, H, sx, sy, W * S, H * S);
      const k = Math.max(1, Math.min(2.2, 0.92 * W * S / (canvas.clientWidth || W * S)));
      CW = W * S / k; CH = H * S / k;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      drawHud(ctx, st, indoor, buzz, touch);
      if (st.phase !== lastPhase) { lastPhase = st.phase; setUiPhase(st.phase); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      canvas.removeEventListener("pointerdown", pdown);
      canvas.removeEventListener("pointermove", pmove);
      canvas.removeEventListener("pointerup", pup);
      canvas.removeEventListener("pointercancel", pup);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 8, boxSizing: "border-box", zIndex: 150 }}>
      <canvas ref={canvasRef} width={W * S} height={H * S} style={{ border: "4px solid #283040", borderRadius: 4, imageRendering: "pixelated", width: "auto", height: "auto", maxWidth: "100%", maxHeight: "calc(100dvh - 90px)", touchAction: "none" }} />
      {touch && (uiPhase === "line" || uiPhase === "inside" || uiPhase === "enter") && (
        <div style={{ display: "flex", gap: 12 }}>
          {uiPhase === "line" && <button onPointerDown={e => { e.preventDefault(); actRef.current.cut(); }} style={touchBtn("#c08a20")}>CUT THE LINE</button>}
          <button onPointerDown={e => { e.preventDefault(); actRef.current.bail(); }} style={touchBtn("#7a7a88")}>BAIL</button>
        </div>
      )}
    </div>
  );
}
