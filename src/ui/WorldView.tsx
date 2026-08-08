import { useEffect, useRef, useState } from "react";
import { STEP_MS, ZONE_LABEL } from "../game/balance";
import type { Direction, RunState } from "../game/types";
import { facingTarget, zoneAt } from "../game/world/logic";
import { facingNpc, talkCooling } from "../game/world/npcLogic";
import { drawWorld, VIEW_H, VIEW_W } from "../render/renderer";
import { palette } from "./theme";
import { TouchControls } from "./TouchControls";

/** Grace period after the first step before held-key repeat kicks in. */
const REPEAT_DELAY_MS = 190;

const KEY_DIR: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
  W: "up",
  S: "down",
  A: "left",
  D: "right",
};

interface Props {
  run: RunState;
  onMove: (dir: Direction) => void;
  onInteract: () => void;
  /** Movement is suppressed while a card or the set break owns the screen. */
  frozen: boolean;
}

export function WorldView({ run, onMove, onInteract, frozen }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef(run);
  const heldRef = useRef<Direction[]>([]);
  const stepRef = useRef(0);
  const lastPosRef = useRef(run.pos);
  const frozenRef = useRef(frozen);
  const nextStepRef = useRef(0);
  const [, forceTick] = useState(0);

  runRef.current = run;
  frozenRef.current = frozen;

  // Toggle the walk frame whenever the player actually changes tiles.
  if (lastPosRef.current.x !== run.pos.x || lastPosRef.current.y !== run.pos.y) {
    stepRef.current = stepRef.current === 0 ? 1 : 0;
    lastPosRef.current = run.pos;
  }

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "e" || e.key === "E") {
        e.preventDefault();
        onInteract();
        return;
      }
      const dir = KEY_DIR[e.key];
      if (!dir) return;
      e.preventDefault();
      // The OS fires its own key-repeat; we run our own cadence instead.
      if (e.repeat) return;
      const held = heldRef.current;
      if (held.includes(dir)) return;
      held.unshift(dir);
      // Step immediately so a tap moves one tile, then wait out the repeat
      // delay before the held-key cadence takes over.
      if (!frozenRef.current) {
        onMove(dir);
        nextStepRef.current = performance.now() + REPEAT_DELAY_MS;
      }
    };
    const up = (e: KeyboardEvent) => {
      const dir = KEY_DIR[e.key];
      if (!dir) return;
      heldRef.current = heldRef.current.filter((d) => d !== dir);
    };
    const blur = () => {
      heldRef.current = [];
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [onInteract, onMove]);

  // Auto-repeat while a direction stays held. Polled faster than the step rate
  // so the cadence stays accurate rather than quantised to the interval.
  useEffect(() => {
    const id = setInterval(() => {
      if (frozenRef.current) return;
      const dir = heldRef.current[0];
      if (!dir) return;
      const now = performance.now();
      if (now < nextStepRef.current) return;
      onMove(dir);
      nextStepRef.current = now + STEP_MS;
    }, 16);
    return () => clearInterval(id);
  }, [onMove]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let frame = 0;
    const loop = () => {
      frame++;
      drawWorld(ctx, runRef.current, frame, stepRef.current);
      if (frame % 6 === 0) forceTick((n) => n + 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const [hasTouch] = useState(() => "ontouchstart" in window || navigator.maxTouchPoints > 0);

  const met = facingNpc(run);
  const target = facingTarget(run);
  const zone = zoneAt(run);
  const zoneText = ZONE_LABEL[zone];

  return (
    <div style={{ position: "relative", lineHeight: 0 }}>
      <canvas
        ref={canvasRef}
        width={VIEW_W}
        height={VIEW_H}
        style={{
          width: "100%",
          display: "block",
          imageRendering: "pixelated",
          border: `1px solid ${palette.panelEdge}`,
          background: "#11131a",
        }}
      />

      {zoneText && (
        <div
          style={{
            position: "absolute",
            top: 8,
            left: 8,
            fontSize: 6,
            letterSpacing: 1,
            color: zone === "rail" ? palette.orange : palette.dim,
            background: "rgba(8,8,14,0.72)",
            padding: "4px 6px",
            lineHeight: 1.4,
          }}
        >
          {zoneText}
        </div>
      )}

      {run.toast && (
        <div
          style={{
            position: "absolute",
            top: 8,
            right: 8,
            maxWidth: "58%",
            fontSize: 6,
            lineHeight: 1.9,
            color: palette.text,
            background: "rgba(8,8,14,0.86)",
            border: `1px solid ${palette.panelEdge}`,
            padding: "6px 8px",
            opacity: Math.min(1, run.toast.ttl),
          }}
        >
          {run.toast.text}
        </div>
      )}

      <div
        style={{
          position: "absolute",
          bottom: 8,
          left: "50%",
          transform: "translateX(-50%)",
          fontSize: 6,
          lineHeight: 1.8,
          textAlign: "center",
          color: palette.dim,
          background: "rgba(8,8,14,0.78)",
          padding: "5px 10px",
          whiteSpace: "nowrap",
        }}
      >
        {met ? (
          talkCooling(run, met.npc.id) > 0 ? (
            <span style={{ color: palette.faint }}>
              {met.def.title} — said their piece for now
            </span>
          ) : (
            <span style={{ color: palette.text }}>
              <b style={{ color: "#8fe0ff" }}>E</b> · Talk to {met.def.title}
            </span>
          )
        ) : target ? (
          target.cooling > 0 ? (
            <span style={{ color: palette.faint }}>
              {target.label} — {Math.ceil(target.cooling)}s
            </span>
          ) : (
            <span style={{ color: palette.text }}>
              <b style={{ color: palette.orange }}>E</b> · {target.def.label} — {target.label}
            </span>
          )
        ) : (
          <span style={{ color: palette.faint }}>WASD / ARROWS TO MOVE · E TO INTERACT</span>
        )}
      </div>

      {hasTouch && (
        <TouchControls onMove={onMove} onInteract={onInteract} frozen={frozen} />
      )}
    </div>
  );
}
