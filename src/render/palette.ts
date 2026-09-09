import type { Phase } from "../game/types";

/**
 * Day/night pass. Each phase gets a tint drawn over the finished frame plus a
 * stage-glow strength, so the time of day is readable from colour alone.
 */
export interface PhaseLight {
  /** rgba tint composited over the whole map. */
  tint: string;
  /** 0–1, how hard the stage throws light onto the crowd. */
  glow: number;
  /** Colour of that stage light. */
  glowColor: string;
}

export const PHASE_LIGHT: Record<Phase, PhaseLight> = {
  lot: { tint: "rgba(255,200,120,0.10)", glow: 0, glowColor: "#ffcc66" },
  entry: { tint: "rgba(90,70,160,0.26)", glow: 0.15, glowColor: "#ffaa55" },
  setOne: { tint: "rgba(20,20,70,0.50)", glow: 0.75, glowColor: "#ff8844" },
  setBreak: { tint: "rgba(30,30,60,0.38)", glow: 0.3, glowColor: "#ffddaa" },
  setTwo: { tint: "rgba(10,8,45,0.62)", glow: 0.95, glowColor: "#aa66ff" },
  encore: { tint: "rgba(15,5,50,0.58)", glow: 1, glowColor: "#ff55aa" },
};

export const C = {
  grass: ["#2f5d34", "#356a3a", "#294f2d"],
  grassTuft: "#1f4423",
  dirt: ["#6b5535", "#77603c", "#5e4a2e"],
  dirtSpeck: "#4d3c25",
  path: ["#8a7f68", "#948972", "#7d735e"],
  fence: "#3a3126",
  fencePost: "#2a231a",
  tree: "#1d4023",
  treeDark: "#16321b",
  trunk: "#4a3520",
  vanBody: ["#8a4b3a", "#3f6087", "#7a6a3c", "#5c3f6b"],
  vanGlass: "#22303a",
  stage: "#1a1720",
  truss: "#3d3a48",
  speaker: "#141218",
  speakerCone: "#2e2a35",
  rail: "#5a6270",
  railPost: "#3c424c",
  skin: ["#c98a5e", "#8d5a34", "#e0ab7f", "#6b4425"],
  hair: ["#2b1d13", "#4a3320", "#1a1a1a", "#6b4a22", "#8a3a2a"],
  shirt: ["#c4553f", "#3f7ab0", "#5a9e52", "#b58a3c", "#8a4fa8", "#3f9e94"],
  waterTank: "#5b8fb0",
  waterMetal: "#8f9aa3",
  portaBlue: "#2f5f9e",
  portaDoor: "#254c80",
  truck: "#c9bda6",
  truckTrim: "#a8462f",
  awning: "#d4763f",
  tent: "#b8543f",
  tentDark: "#8f3f2f",
  cooler: "#c8ccd0",
  shirtRack: "#d8d2c4",
  playerShirt: "#e0663f",
  playerPants: "#33405c",
  outline: "#0e0d12",
};

/** Cheap deterministic per-cell noise so decoration doesn't flicker. */
export function cellHash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function pick<T>(arr: T[], h: number): T {
  return arr[Math.floor(h * arr.length) % arr.length];
}
