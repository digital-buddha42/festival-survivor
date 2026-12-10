import { useEffect, useRef, useState } from "react";
import AirportSecurity from "./AirportSecurity";
import PlaneBathroom from "./PlaneBathroom";
import { TRAVEL, MODES, buildTrip, addFx, TripEvent, JourneyFx, TripOpt } from "../travel";

const FONT = "'Press Start 2P',monospace";
const page: React.CSSProperties = { width: "100%", minHeight: "100vh", background: "#0a0a0a", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: FONT, padding: 16, boxSizing: "border-box" };
const card: React.CSSProperties = { background: "#0c0816", border: "2px solid #5ab4ff", padding: "22px 20px", maxWidth: 420, width: "100%", boxShadow: "0 0 40px #5ab4ff33" };

const label = (fx: JourneyFx) => {
  const bits: string[] = [];
  if (fx.cash) bits.push(`${fx.cash > 0 ? "+" : "-"}$${Math.abs(fx.cash)}`);
  if (fx.energy) bits.push(`${fx.energy > 0 ? "+" : ""}${fx.energy} energy`);
  if (fx.hydration) bits.push(`${fx.hydration > 0 ? "+" : ""}${fx.hydration} water`);
  if (fx.vibe) bits.push(`${fx.vibe > 0 ? "+" : ""}${fx.vibe} vibe`);
  if (fx.bladder) bits.push(`${fx.bladder > 0 ? "+" : ""}${fx.bladder} bladder`);
  return bits.join(" · ");
};

interface Props {
  venueKey: string;
  venueName: string;
  venueEmoji: string;
  /** Cash you'd start the night with, so the planner can show what you can afford. */
  cash: number;
  onDone: (fx: JourneyFx, mode: string) => void;
  onBack: () => void;
}

// Pick how you get there, play the stops, arrive with what's left. Keys: Up/Down + Enter, Esc backs out of the planner.
export default function Travel({ venueKey, venueName, venueEmoji, cash, onDone, onBack }: Props) {
  const info = TRAVEL[venueKey];
  const [mode, setMode] = useState<string | null>(null);
  const [events, setEvents] = useState<TripEvent[]>([]);
  const [i, setI] = useState(0);
  const [total, setTotal] = useState<JourneyFx>({});
  const [result, setResult] = useState<{ text: string; fx: JourneyFx } | null>(null);
  const [cur, setCur] = useState(0);
  const money = Math.max(0, cash + (total.cash || 0));
  const doneRef = useRef(false);

  const modes = info.modes.map(m => MODES[m]);
  const chooseMode = (id: string) => {
    const m = MODES[id];
    if (m.cost > cash) return;
    setMode(id);
    setEvents(buildTrip(id));
    setTotal(addFx({ cash: -m.cost }, m.baseFx));
    setI(0); setCur(0); setResult(null);
  };
  const choose = (o: TripOpt) => {
    if (result) return;
    const bad = o.risk && Math.random() < o.risk && o.lose;
    const fx = bad ? (o.lose as { fx: JourneyFx }).fx : (o.fx || {});
    const text = bad ? (o.lose as { text: string }).text : o.text;
    setResult({ text, fx });
    setTotal(t => addFx(t, fx));
  };
  const next = () => {
    if (!result) return;
    setResult(null); setCur(0);
    setI(n => n + 1);
  };
  const arrive = () => { if (doneRef.current) return; doneRef.current = true; onDone(total, mode || ""); };

  const ev = mode && i < events.length ? events[i] : null;
  const arrived = !!mode && i >= events.length;

  const gameOn = !!ev && !result && (ev.id === "airport" || ev.id === "planepee");
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (gameOn) return;
      const n = !mode ? modes.length + 1 : ev && !result ? ev.opts.length : 1;
      if (e.key === "ArrowDown" || e.key === "s") { e.preventDefault(); setCur(c => Math.min(n - 1, c + 1)); }
      else if (e.key === "ArrowUp" || e.key === "w") { e.preventDefault(); setCur(c => Math.max(0, c - 1)); }
      else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!mode) { if (cur >= modes.length) onBack(); else chooseMode(modes[cur].id); }
        else if (result) next();
        else if (ev) choose(ev.opts[cur]);
        else if (arrived) arrive();
      } else if (e.key === "Escape" && !mode) { e.preventDefault(); onBack(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const btn = (active: boolean, blocked = false): React.CSSProperties => ({ background: active ? "#1a1228" : "#110c1c", border: `1px solid ${active ? "#5ab4ff" : "#2e2840"}`, color: blocked ? "#555" : active ? "#fff" : "#bbb", padding: "9px 12px", fontSize: 7, fontFamily: FONT, cursor: blocked ? "default" : "pointer", textAlign: "left", lineHeight: 1.8 });

  return (
    <div style={page} data-screen="travel">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');`}</style>
      <div style={card}>
        <div style={{ color: "#5ab4ff", fontSize: 8, textAlign: "center", letterSpacing: 2, marginBottom: 6 }}>{venueEmoji} {venueName.toUpperCase()} IS {info.from.toUpperCase()}</div>
        <div style={{ color: "#8f8", fontSize: 8, textAlign: "center", marginBottom: 14 }}>YOUR WALLET: ${money}</div>

        {!mode && (<>
          <div style={{ color: "#ccc", fontSize: 7, lineHeight: 2, marginBottom: 14 }}>No walking there. How are you getting to the show?</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {modes.map((m, k) => {
              const blocked = m.cost > cash;
              return (
                <button key={m.id} onClick={() => chooseMode(m.id)} style={btn(cur === k, blocked)}>
                  <div>{cur === k ? "▶ " : ""}{m.emoji} {m.name} · ${m.cost}</div>
                  <div style={{ color: blocked ? "#a05050" : "#777", fontSize: 6 }}>{blocked ? `Need $${m.cost}` : m.blurb}</div>
                </button>
              );
            })}
            <button onClick={onBack} style={btn(cur === modes.length)}>{cur === modes.length ? "▶ " : ""}STAY HOME (BACK)</button>
          </div>
        </>)}

        {ev && !result && ev.id === "airport" && (
          <AirportSecurity key={i} onDone={(text, fx) => { setResult({ text, fx }); setTotal(t => addFx(t, fx)); }} />
        )}

        {ev && !result && ev.id === "planepee" && (
          <PlaneBathroom key={i} onDone={(text, fx) => { setResult({ text, fx }); setTotal(t => addFx(t, fx)); }} />
        )}

        {ev && !result && ev.id !== "airport" && ev.id !== "planepee" && (<>
          <div style={{ fontSize: 30, textAlign: "center" }}>{ev.emoji}</div>
          <div style={{ color: "#ffd84a", fontSize: 9, textAlign: "center", margin: "8px 0 4px", letterSpacing: 2 }}>{ev.title}</div>
          <div style={{ color: "#555", fontSize: 6, textAlign: "center", marginBottom: 10 }}>STOP {i + 1} OF {events.length}</div>
          <div style={{ color: "#ccc", fontSize: 7, lineHeight: 2, marginBottom: 14 }}>{ev.text}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {ev.opts.map((o, k) => (
              <button key={k} onClick={() => choose(o)} style={btn(cur === k)}>
                <div>{cur === k ? "▶ " : ""}{o.label}</div>
                {o.hint ? <div style={{ color: "#777", fontSize: 6 }}>{o.hint}</div> : null}
              </button>
            ))}
          </div>
        </>)}

        {ev && result && (<>
          <div style={{ fontSize: 30, textAlign: "center" }}>{ev.emoji}</div>
          <div style={{ color: "#ccc", fontSize: 7, lineHeight: 2, margin: "12px 0" }}>{result.text}</div>
          <div style={{ color: "#8ac", fontSize: 7, marginBottom: 14 }}>{label(result.fx) || "No change."}</div>
          <button onClick={next} style={btn(true)}>▶ {i + 1 >= events.length ? "ARRIVE" : "KEEP GOING"}</button>
        </>)}

        {arrived && (<>
          <div style={{ fontSize: 30, textAlign: "center" }}>🎪</div>
          <div style={{ color: "#ffd84a", fontSize: 9, textAlign: "center", margin: "8px 0 12px", letterSpacing: 2 }}>YOU MADE IT</div>
          <div style={{ color: "#ccc", fontSize: 7, lineHeight: 2, marginBottom: 10 }}>Dusty road dust, wrinkled shirt, a wallet that's had better days. Here's what the trip did to you:</div>
          <div style={{ color: "#8ac", fontSize: 7, lineHeight: 2, marginBottom: 14 }}>{label(total) || "Nothing. Smooth trip."}</div>
          <button onClick={arrive} style={btn(true)}>▶ GO TO THE SHOW</button>
        </>)}
      </div>
    </div>
  );
}
