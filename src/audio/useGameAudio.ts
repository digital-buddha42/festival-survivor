import { useEffect, useRef } from "react";
import type { Phase, RunState, Stats } from "../game/types";
import {
  playAccident,
  playBladderWarning,
  playCardAppear,
  playChoiceConfirm,
  playDeath,
  playDismiss,
  playInteract,
  playItemPickup,
  playNpcTalk,
  playPhaseChange,
  playSetBreakStart,
  playStatCritical,
  playStep,
  playStrike,
  playSurvived,
  setAmbientIntensity,
  startAmbient,
  stopAmbient,
} from "./sfx";

const AMBIENT_INTENSITY: Record<Phase, number> = {
  lot: 0.3,
  entry: 0.5,
  setOne: 0.8,
  setBreak: 0.5,
  setTwo: 1.0,
  encore: 0.9,
};

interface Snapshot {
  phase: Phase;
  cardId: string | null;
  resolution: string | null;
  posX: number;
  posY: number;
  strikes: number;
  status: string;
  hadAccident: boolean;
  bladder: number;
  cooldownKeys: string[];
  stats: Stats;
  inventoryCount: number;
}

function snap(run: RunState): Snapshot {
  return {
    phase: run.phase,
    cardId: run.cardId,
    resolution: run.resolution,
    posX: run.pos.x,
    posY: run.pos.y,
    strikes: run.strikes,
    status: run.status,
    hadAccident: run.hadAccident,
    bladder: run.bladder,
    cooldownKeys: Object.keys(run.cooldowns).filter((k) => run.cooldowns[k] > 0),
    stats: { ...run.stats },
    inventoryCount: run.inventory.length,
  };
}

export function useGameAudio(run: RunState): void {
  const prevRef = useRef<Snapshot | null>(null);
  const bladderWarnRef = useRef(0);

  useEffect(() => {
    startAmbient(AMBIENT_INTENSITY[run.phase]);
    return () => stopAmbient();
  }, [run.phase]);

  useEffect(() => {
    const p = prevRef.current;
    if (!p) {
      prevRef.current = snap(run);
      return;
    }

    if (run.status === "over" && p.status !== "over") {
      if (run.ending?.cause === "survived") playSurvived();
      else playDeath();
    }

    if (run.phase !== p.phase) {
      if (run.phase === "setBreak") playSetBreakStart();
      else playPhaseChange();
      setAmbientIntensity(AMBIENT_INTENSITY[run.phase]);
    }

    if (run.cardId && run.cardId !== p.cardId) {
      if (run.cardId.startsWith("npc-")) playNpcTalk();
      else playCardAppear();
    }

    if (!run.cardId && p.cardId && run.resolution && !p.resolution) playChoiceConfirm();
    if (!run.resolution && p.resolution) playDismiss();
    if (run.inventory.length > p.inventoryCount) playItemPickup();

    if (run.strikes > p.strikes) playStrike();

    if ((run.pos.x !== p.posX || run.pos.y !== p.posY) && run.status === "running") {
      playStep();
    }

    if (run.hadAccident && !p.hadAccident) playAccident();

    if (run.status === "running") {
      const activeKeys = Object.keys(run.cooldowns).filter(
        (k) => !k.startsWith("npc:") && run.cooldowns[k] > 0
      );
      const newInteraction = activeKeys.some((k) => !p.cooldownKeys.includes(k));
      if (newInteraction) playInteract();
    }

    const CRITICAL = 25;
    const statKeys = ["hydration", "energy", "vibe", "sanity"] as const;
    for (const key of statKeys) {
      if (p.stats[key] >= CRITICAL && run.stats[key] < CRITICAL && run.stats[key] > 0) {
        playStatCritical();
        break;
      }
    }

    if (run.bladder >= 76 && run.status === "running") {
      const now = Date.now();
      if (now - bladderWarnRef.current > 8000) {
        bladderWarnRef.current = now;
        playBladderWarning();
      }
    }

    prevRef.current = snap(run);
  });
}
