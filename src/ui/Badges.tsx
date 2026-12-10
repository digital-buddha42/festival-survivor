import { useEffect } from "react";
import { BadgeView, TIER_NAMES, TIER_COLORS } from "../badges";

const FONT = "'Press Start 2P',monospace";

// Your career: every badge with its tier and progress. Esc/Enter goes back.
export default function BadgesScreen({ views, title, onBack }: { views: BadgeView[]; title?: string; onBack: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " " || e.key === "b" || e.key === "B") { e.preventDefault(); onBack(); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onBack]);
  const earned = views.filter(v => v.tier > 0).length;
  return (
    <div data-screen="badges" style={{ width: "100%", minHeight: "100vh", background: "#0a0a0a", display: "flex", flexDirection: "column", alignItems: "center", fontFamily: FONT, padding: "28px 14px", boxSizing: "border-box" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');`}</style>
      <h2 style={{ color: "#ffd84a", fontSize: 14, marginBottom: 6, textShadow: "0 0 10px #ffd84a" }}>🏅 YOUR BADGES</h2>
      <p style={{ color: "#555", fontSize: 7, marginBottom: 6 }}>THERE'S NO ONE WAY TO WIN. DO YOU.</p>
      {title && <p style={{ color: "#8ac", fontSize: 7, marginBottom: 14 }}>TITLE: {title}</p>}
      <p style={{ color: "#777", fontSize: 7, marginBottom: 16 }}>{earned} OF {views.length} STARTED</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center", maxWidth: 820, width: "100%" }}>
        {views.map(v => {
          const col = TIER_COLORS[v.tier];
          const t = v.badge.tiers;
          const lo = v.tier === 0 ? 0 : t[v.tier - 1];
          const hi = v.next ?? t[2];
          const pct = v.next === null ? 100 : Math.max(0, Math.min(100, Math.round(100 * (v.value - lo) / (hi - lo))));
          return (
            <div key={v.badge.id} data-badge={v.badge.id} data-tier={v.tier} style={{ flex: "1 1 240px", maxWidth: 260, background: "#111", border: `2px solid ${col}`, padding: 14, opacity: v.tier ? 1 : 0.7 }}>
              <div style={{ fontSize: 28, marginBottom: 6, filter: v.tier ? "none" : "grayscale(1)" }}>{v.badge.emoji}</div>
              <div style={{ color: v.tier ? col : "#888", fontSize: 8, marginBottom: 4 }}>{v.badge.name}</div>
              <div style={{ color: v.tier ? col : "#555", fontSize: 6, marginBottom: 8 }}>{v.tier ? `${TIER_NAMES[v.tier]} ★`.replace("★", "★".repeat(v.tier)) : "NOT YET"}</div>
              <div style={{ color: "#999", fontSize: 6, lineHeight: 1.8, marginBottom: 8 }}>{v.badge.desc}</div>
              <div style={{ height: 6, background: "#1a1428", border: "1px solid #2e2840", marginBottom: 4 }}><div style={{ width: `${pct}%`, height: "100%", background: col === "#444" ? "#555" : col }} /></div>
              <div style={{ color: "#777", fontSize: 6 }}>{v.value} {v.badge.unit}{v.next !== null ? ` · NEXT AT ${v.next}` : " · MAXED"}</div>
              {v.note && <div style={{ color: "#8ac", fontSize: 6, marginTop: 6 }}>{v.note}</div>}
            </div>
          );
        })}
      </div>
      <button onClick={onBack} style={{ marginTop: 22, background: "transparent", border: "2px solid #888", color: "#aaa", padding: "10px 20px", fontSize: 8, fontFamily: FONT, cursor: "pointer" }}>← BACK</button>
    </div>
  );
}
