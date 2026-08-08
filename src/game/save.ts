import type { RunState } from "./types";

const SAVE_KEY = "fs:run";
const HISTORY_KEY = "fs:history";
const SAVE_VERSION = 1;
const MAX_HISTORY = 20;

interface SaveEnvelope {
  version: number;
  run: RunState;
  savedAt: number;
}

export interface RunRecord {
  score: number;
  cause: string;
  phase: string;
  duration: number;
  cardsPlayed: number;
  strikes: number;
  timestamp: number;
}

export function saveRun(run: RunState): void {
  if (run.status === "over") return;
  try {
    const envelope: SaveEnvelope = { version: SAVE_VERSION, run, savedAt: Date.now() };
    localStorage.setItem(SAVE_KEY, JSON.stringify(envelope));
  } catch {
    // Storage full or unavailable — silently skip.
  }
}

export function loadRun(): RunState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const envelope: SaveEnvelope = JSON.parse(raw);
    if (envelope.version !== SAVE_VERSION) {
      clearSave();
      return null;
    }
    const run = envelope.run;
    if (!run || typeof run.seed !== "number" || typeof run.phase !== "string") {
      clearSave();
      return null;
    }
    return run;
  } catch {
    clearSave();
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Nothing to do.
  }
}

export function hasSave(): boolean {
  try {
    return localStorage.getItem(SAVE_KEY) !== null;
  } catch {
    return false;
  }
}

export function addRunToHistory(run: RunState): void {
  if (!run.ending) return;
  const record: RunRecord = {
    score: run.score,
    cause: run.ending.cause,
    phase: run.ending.phase,
    duration: run.runElapsed,
    cardsPlayed: run.drawn.length,
    strikes: run.strikes,
    timestamp: Date.now(),
  };
  try {
    const history = getHistory();
    history.unshift(record);
    if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Storage full — skip.
  }
}

export function getHistory(): RunRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
