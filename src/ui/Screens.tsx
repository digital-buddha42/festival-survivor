import { useCallback, useEffect, useState } from "react";
import { PHASE_META, PHASE_ORDER } from "../game/balance";
import type { RunRecord } from "../game/save";
import type { Item, RunState } from "../game/types";
import { font, palette, panel } from "./theme";

function useMenuNav(count: number, onSelect: (i: number) => void) {
  const [cursor, setCursor] = useState(0);
  const clamped = Math.min(cursor, count - 1);

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (
        e.key === "ArrowLeft" || e.key === "ArrowUp" ||
        e.key === "a" || e.key === "A" ||
        e.key === "w" || e.key === "W"
      ) {
        e.preventDefault();
        setCursor((c) => (c - 1 + count) % count);
      } else if (
        e.key === "ArrowRight" || e.key === "ArrowDown" ||
        e.key === "d" || e.key === "D" ||
        e.key === "s" || e.key === "S"
      ) {
        e.preventDefault();
        setCursor((c) => (c + 1) % count);
      } else if (e.key === "Enter" || e.key === " " || e.key === "e" || e.key === "E") {
        e.preventDefault();
        onSelect(clamped);
      }
    },
    [count, clamped, onSelect]
  );

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  return clamped;
}

const CAUSE_LABEL: Record<string, string> = {
  hydration: "HEATSTROKE",
  energy: "BONKED",
  vibe: "CHECKED OUT",
  sanity: "LOST IT",
  strikes: "EJECTED",
  survived: "SURVIVED",
};

function formatDuration(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export function TitleScreen({
  onStart,
  onContinue,
  history,
}: {
  onStart: () => void;
  onContinue?: () => void;
  history: RunRecord[];
}) {
  const actions = onContinue ? [onStart, onContinue] : [onStart];
  const cursor = useMenuNav(actions.length, (i) => actions[i]());

  const btnBase = (color: string, selected: boolean): React.CSSProperties => ({
    background: selected ? `${color}18` : "transparent",
    border: `2px solid ${color}`,
    color,
    padding: "14px 34px",
    font,
    fontSize: 10,
    letterSpacing: 2,
    cursor: "pointer",
    textShadow: `0 0 10px ${color}`,
    boxShadow: selected ? `0 0 28px ${color}88, inset 0 0 14px ${color}22` : `0 0 28px ${color}33`,
    outline: "none",
  });

  return (
    <div style={{ textAlign: "center", maxWidth: 520, padding: "0 20px" }}>
      <div style={{ fontSize: 52, marginBottom: 20 }}>🎪</div>
      <h1
        style={{
          fontSize: 22,
          color: palette.green,
          letterSpacing: 3,
          margin: "0 0 6px",
          textShadow: `0 0 24px ${palette.green}`,
        }}
      >
        FESTIVAL
      </h1>
      <h2
        style={{
          fontSize: 14,
          color: palette.orange,
          letterSpacing: 6,
          margin: "0 0 28px",
          textShadow: `0 0 24px ${palette.orange}`,
        }}
      >
        SURVIVOR
      </h2>
      <p style={{ fontSize: 8, color: palette.dim, lineHeight: 2.4, marginBottom: 32 }}>
        ONE SHOW. ONE RUN. NO CONTINUES.
        <br />
        MANAGE FIVE STATS THROUGH THE LOT,
        <br />
        THE GATE, TWO SETS AND AN ENCORE.
      </p>
      <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
        <button
          onClick={onStart}
          style={btnBase(palette.green, cursor === 0)}
        >
          {cursor === 0 ? "▸" : "▶"} NEW RUN
        </button>
        {onContinue && (
          <button
            onClick={onContinue}
            style={btnBase(palette.orange, cursor === 1)}
          >
            {cursor === 1 ? "▸" : "↩"} CONTINUE
          </button>
        )}
      </div>
      <p style={{ fontSize: 6, color: palette.faint, marginTop: 34, lineHeight: 2.2 }}>
        WASD / ARROWS NAVIGATE · ENTER / E SELECT
      </p>

      {history.length > 0 && (
        <div style={{ marginTop: 40 }}>
          <div
            style={{
              fontSize: 6,
              color: palette.dim,
              letterSpacing: 2,
              marginBottom: 14,
            }}
          >
            PAST RUNS
          </div>
          <div
            style={{
              ...panel({ textAlign: "left" }),
              maxHeight: 200,
              overflowY: "auto",
            }}
          >
            {history.slice(0, 10).map((r, i) => {
              const survived = r.cause === "survived";
              return (
                <div
                  key={`${r.timestamp}-${i}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 6,
                    color: survived ? palette.green : palette.dim,
                    lineHeight: 2.8,
                    borderBottom: i < history.length - 1 ? `1px solid ${palette.faint}` : "none",
                    paddingBottom: 4,
                    marginBottom: 4,
                    gap: 8,
                  }}
                >
                  <span style={{ flex: "0 0 auto" }}>
                    {PHASE_META[r.phase as keyof typeof PHASE_META]?.emoji ?? "?"}{" "}
                    {CAUSE_LABEL[r.cause] ?? r.cause}
                  </span>
                  <span style={{ color: palette.faint }}>{formatDuration(r.duration)}</span>
                  <span style={{ color: palette.orange, minWidth: 50, textAlign: "right" }}>
                    {r.score} pts
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function RunOverScreen({ run, onRestart }: { run: RunState; onRestart: () => void }) {
  const ending = run.ending!;
  const survived = ending.cause === "survived";
  const accent = survived ? palette.green : palette.red;
  const minutes = Math.floor(run.runElapsed / 60);
  const seconds = Math.floor(run.runElapsed % 60);

  useMenuNav(1, () => onRestart());

  return (
    <div style={{ textAlign: "center", maxWidth: 520, padding: "0 20px" }}>
      <div style={{ fontSize: 52, marginBottom: 18 }}>{survived ? "🎉" : "💀"}</div>
      <h1
        style={{
          fontSize: 17,
          color: accent,
          letterSpacing: 3,
          margin: "0 0 20px",
          textShadow: `0 0 24px ${accent}`,
        }}
      >
        {ending.title}
      </h1>
      <p
        style={{
          fontSize: 8,
          color: "#9a9ab0",
          lineHeight: 2.3,
          margin: "0 auto 28px",
          maxWidth: 440,
        }}
      >
        {ending.epitaph}
      </p>

      <div style={{ ...panel({ textAlign: "left", marginBottom: 26 }) }}>
        {[
          ["MADE IT TO", `${PHASE_META[ending.phase].emoji} ${PHASE_META[ending.phase].name}`],
          ["TIME ON SITE", `${minutes}m ${String(seconds).padStart(2, "0")}s`],
          ["CARDS PLAYED", String(run.drawn.length)],
          ["STRIKES", String(run.strikes)],
          ["CASH LEFT", `$${run.stats.cash}`],
        ].map(([k, v]) => (
          <div
            key={k}
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 7,
              color: palette.dim,
              marginBottom: 9,
            }}
          >
            <span>{k}</span>
            <span style={{ color: palette.text }}>{v}</span>
          </div>
        ))}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 9,
            color: palette.orange,
            borderTop: `1px solid ${palette.faint}`,
            paddingTop: 12,
            marginTop: 4,
          }}
        >
          <span>SCORE</span>
          <span>{run.score}</span>
        </div>
      </div>

      <button
        onClick={onRestart}
        style={{
          background: `${accent}18`,
          border: `2px solid ${accent}`,
          color: accent,
          padding: "13px 30px",
          font,
          fontSize: 9,
          letterSpacing: 2,
          cursor: "pointer",
          boxShadow: `0 0 28px ${accent}88, inset 0 0 14px ${accent}22`,
          outline: "none",
        }}
      >
        ▸ RUN IT BACK ⏎
      </button>
    </div>
  );
}

export function PhaseHeader({ run }: { run: RunState }) {
  const meta = PHASE_META[run.phase];
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 12,
        gap: 16,
      }}
    >
      <div>
        <div style={{ fontSize: 11, color: palette.text }}>
          {meta.emoji} {meta.name.toUpperCase()}
        </div>
        <div style={{ fontSize: 7, color: palette.dim, marginTop: 6 }}>{meta.blurb}</div>
      </div>
      <div style={{ display: "flex", gap: 5 }}>
        {PHASE_ORDER.map((p) => {
          const done = PHASE_ORDER.indexOf(p) < PHASE_ORDER.indexOf(run.phase);
          const now = p === run.phase;
          return (
            <div
              key={p}
              title={PHASE_META[p].name}
              style={{
                width: 22,
                height: 4,
                background: now ? palette.green : done ? palette.dim : palette.faint,
                boxShadow: now ? `0 0 8px ${palette.green}` : "none",
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

export function InventoryStrip({
  inventory,
  onUse,
}: {
  inventory: Item[];
  onUse: (index: number) => void;
}) {
  return (
    <div style={panel()}>
      <div style={{ fontSize: 6, color: palette.dim, letterSpacing: 2, marginBottom: 10 }}>
        🎒 WHAT YOU'RE CARRYING
      </div>
      {inventory.length === 0 ? (
        <div style={{ fontSize: 7, color: palette.faint, lineHeight: 2 }}>
          Nothing. Bold strategy.
        </div>
      ) : (
        inventory.map((item, i) => (
          <button
            key={`${item.id}-${i}`}
            onClick={() => onUse(i)}
            title={item.blurb}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              width: "100%",
              background: "transparent",
              border: `1px solid ${palette.faint}`,
              color: palette.text,
              padding: "8px 9px",
              marginBottom: 6,
              font,
              fontSize: 7,
              cursor: "pointer",
              textAlign: "left",
            }}
          >
            <span style={{ fontSize: 14 }}>{item.emoji}</span>
            <span style={{ flex: 1 }}>{item.name}</span>
            <span style={{ fontSize: 8 }}>
              {item.risk === "hot" ? "🔴" : item.risk === "grey" ? "🟡" : "🟢"}
            </span>
          </button>
        ))
      )}
    </div>
  );
}

export function LogPanel({ run }: { run: RunState }) {
  return (
    <div style={panel({ flex: 1, minHeight: 120 })}>
      <div style={{ fontSize: 6, color: palette.dim, letterSpacing: 2, marginBottom: 10 }}>
        📓 THE NIGHT SO FAR
      </div>
      {run.log.map((entry, i) => (
        <div
          key={entry.id}
          style={{
            fontSize: 7,
            color: i === 0 ? palette.text : palette.dim,
            opacity: Math.max(0.28, 1 - i * 0.14),
            lineHeight: 2,
            marginBottom: 6,
          }}
        >
          {entry.text}
        </div>
      ))}
    </div>
  );
}
