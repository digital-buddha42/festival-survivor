import { useCallback, useEffect, useRef } from "react";
import { STEP_MS } from "../game/balance";
import type { Direction } from "../game/types";
import { palette } from "./theme";

const REPEAT_DELAY = 200;

const BTN: React.CSSProperties = {
  width: 44,
  height: 44,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(255,255,255,0.08)",
  border: `1px solid ${palette.faint}`,
  color: palette.dim,
  fontSize: 18,
  borderRadius: 6,
  userSelect: "none",
  WebkitUserSelect: "none",
  touchAction: "none",
};

interface Props {
  onMove: (dir: Direction) => void;
  onInteract: () => void;
  frozen: boolean;
}

export function TouchControls({ onMove, onInteract, frozen }: Props) {
  const frozenRef = useRef(frozen);
  frozenRef.current = frozen;

  const holdDir = useRef<Direction | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimers = useCallback(() => {
    if (holdTimer.current) { clearTimeout(holdTimer.current); holdTimer.current = null; }
    if (repeatTimer.current) { clearInterval(repeatTimer.current); repeatTimer.current = null; }
    holdDir.current = null;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const startDir = useCallback((dir: Direction) => {
    clearTimers();
    holdDir.current = dir;
    if (!frozenRef.current) onMove(dir);
    holdTimer.current = setTimeout(() => {
      repeatTimer.current = setInterval(() => {
        if (!frozenRef.current && holdDir.current === dir) onMove(dir);
      }, STEP_MS);
    }, REPEAT_DELAY);
  }, [onMove, clearTimers]);

  const stopDir = useCallback(() => clearTimers(), [clearTimers]);

  const dirBtn = (dir: Direction, label: string, style: React.CSSProperties) => (
    <div
      style={{ ...BTN, ...style }}
      onTouchStart={(e) => { e.preventDefault(); startDir(dir); }}
      onTouchEnd={(e) => { e.preventDefault(); stopDir(); }}
      onTouchCancel={stopDir}
    >
      {label}
    </div>
  );

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
        padding: "8px 12px",
        pointerEvents: "auto",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "44px 44px 44px",
          gridTemplateRows: "44px 44px 44px",
          gap: 4,
        }}
      >
        <div />
        {dirBtn("up", "▲", {})}
        <div />
        {dirBtn("left", "◀", {})}
        <div />
        {dirBtn("right", "▶", {})}
        <div />
        {dirBtn("down", "▼", {})}
        <div />
      </div>

      <div
        style={{
          ...BTN,
          width: 56,
          height: 56,
          borderRadius: 28,
          fontSize: 11,
          background: "rgba(255,255,255,0.10)",
          border: `2px solid ${palette.orange}`,
          color: palette.orange,
        }}
        onTouchStart={(e) => { e.preventDefault(); onInteract(); }}
      >
        E
      </div>
    </div>
  );
}
