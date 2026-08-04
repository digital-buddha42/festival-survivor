import { BLADDER, BLADDER_LABEL } from "../game/balance";
import type { Stats } from "../game/types";
import { palette, panel, statMeta } from "./theme";

function Bar({ statKey, value }: { statKey: keyof typeof statMeta; value: number }) {
  const meta = statMeta[statKey];
  const critical = value < 25;
  const color = critical ? palette.red : meta.color;
  return (
    <div style={{ marginBottom: 10 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 7,
          color: critical ? palette.red : palette.dim,
          marginBottom: 4,
        }}
      >
        <span>
          {meta.emoji} {meta.label}
        </span>
        <span>{Math.round(value)}</span>
      </div>
      <div
        style={{
          height: 10,
          background: "#08080c",
          border: `1px solid ${palette.faint}`,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${Math.max(0, Math.min(100, value))}%`,
            background: color,
            boxShadow: critical ? `0 0 8px ${color}` : "none",
            transition: "width 200ms linear, background 300ms",
          }}
        />
      </div>
    </div>
  );
}

/**
 * The bladder reads inverted from every other meter: it fills toward danger
 * rather than draining toward it, so it's drawn with its own colour ramp and
 * sits below a divider to keep it from being scanned as a health bar.
 */
function BladderBar({ value }: { value: number }) {
  const state = BLADDER_LABEL.find((s) => value >= s.at);
  const color =
    value >= BLADDER.criticalAt
      ? palette.red
      : value >= BLADDER.urgentAt
        ? palette.orange
        : value >= BLADDER.awareAt
          ? "#d8c84a"
          : palette.blue;
  const critical = value >= BLADDER.criticalAt;
  return (
    <div
      style={{
        marginTop: 10,
        paddingTop: 10,
        borderTop: `1px solid ${palette.faint}`,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 7,
          color: critical ? palette.red : palette.dim,
          marginBottom: 4,
        }}
      >
        <span>🚽 BLADDER</span>
        <span>{Math.round(value)}</span>
      </div>
      <div
        style={{
          height: 10,
          background: "#08080c",
          border: `1px solid ${palette.faint}`,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${Math.max(0, Math.min(100, value))}%`,
            background: color,
            boxShadow: critical ? `0 0 10px ${color}` : "none",
            transition: "width 200ms linear, background 300ms",
            animation: critical ? "pulse 900ms ease-in-out infinite" : "none",
          }}
        />
      </div>
      {state?.text && (
        <div
          style={{
            fontSize: 6,
            marginTop: 5,
            letterSpacing: 1,
            color: state.urgent ? color : palette.faint,
          }}
        >
          {state.text}
        </div>
      )}
    </div>
  );
}

export function StatPanel({
  stats,
  strikes,
  bladder,
}: {
  stats: Stats;
  strikes: number;
  bladder: number;
}) {
  return (
    <div style={panel()}>
      <Bar statKey="hydration" value={stats.hydration} />
      <Bar statKey="energy" value={stats.energy} />
      <Bar statKey="vibe" value={stats.vibe} />
      <Bar statKey="sanity" value={stats.sanity} />
      <BladderBar value={bladder} />
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderTop: `1px solid ${palette.faint}`,
          paddingTop: 10,
          marginTop: 2,
        }}
      >
        <span style={{ fontSize: 9, color: palette.orange }}>💰 ${stats.cash}</span>
        <span style={{ fontSize: 9, letterSpacing: 2 }}>
          {"⚠️".repeat(strikes)}
          <span style={{ color: palette.faint }}>{"·".repeat(Math.max(0, 3 - strikes))}</span>
        </span>
      </div>
    </div>
  );
}
