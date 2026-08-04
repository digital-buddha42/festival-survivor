import type { Phase } from "../game/types";

export const font = "'Press Start 2P', ui-monospace, monospace";

export const palette = {
  bg: "#07070b",
  panel: "#101018",
  panelEdge: "#22222e",
  text: "#d8d8e4",
  dim: "#5a5a6e",
  faint: "#2e2e3c",
  green: "#00ff88",
  orange: "#ff6b35",
  purple: "#9d4edd",
  blue: "#3aa9ff",
  yellow: "#ffcc00",
  red: "#ff4455",
};

/** The sky behind the run. This is the clock the player actually feels. */
export const phaseSky: Record<Phase, string> = {
  lot: "linear-gradient(180deg, #2a2415 0%, #0d0b08 70%)",
  entry: "linear-gradient(180deg, #33200f 0%, #0d0907 70%)",
  setOne: "linear-gradient(180deg, #201033 0%, #08060f 70%)",
  setBreak: "linear-gradient(180deg, #2b1a2e 0%, #0a0710 70%)",
  setTwo: "linear-gradient(180deg, #120a33 0%, #05040d 70%)",
  encore: "linear-gradient(180deg, #061a2e 0%, #02040a 70%)",
};

export const statMeta = {
  hydration: { label: "HYDRATION", emoji: "💧", color: palette.blue },
  energy: { label: "ENERGY", emoji: "⚡", color: palette.yellow },
  vibe: { label: "VIBE", emoji: "🎵", color: palette.green },
  sanity: { label: "SANITY", emoji: "🧠", color: palette.purple },
} as const;

export const flavorColor = {
  bit: palette.blue,
  clutch: palette.green,
  trap: palette.orange,
  gamble: palette.purple,
} as const;

export function panel(extra: React.CSSProperties = {}): React.CSSProperties {
  return {
    background: palette.panel,
    border: `1px solid ${palette.panelEdge}`,
    padding: 14,
    ...extra,
  };
}
