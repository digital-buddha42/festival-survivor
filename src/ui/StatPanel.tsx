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

export function StatPanel({ stats, strikes }: { stats: Stats; strikes: number }) {
  return (
    <div style={panel()}>
      <Bar statKey="hydration" value={stats.hydration} />
      <Bar statKey="energy" value={stats.energy} />
      <Bar statKey="vibe" value={stats.vibe} />
      <Bar statKey="sanity" value={stats.sanity} />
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
