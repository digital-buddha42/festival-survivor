import { useEffect, useRef, useState } from "react";
import { JourneyFx } from "../travel";

const FONT = "'Press Start 2P',monospace";
const LIMIT = 20;          // seconds before someone knocks you out
const TARGET = 22;         // width of the target, in % of the track
const STEER = 60;          // % per second with an arrow held
const GO_RATE = 30;        // % relief per second on target
const MESS_RATE = 28;      // % mess per second off target

/** Turns relief and mess into the result. */
export function planeOutcome(relief: number, mess: number): { text: string; fx: JourneyFx } {
  const r = Math.max(0, Math.min(1, relief / 100));
  const m = Math.max(0, Math.min(1, mess / 100));
  const bladder = -Math.round(35 * r);
  if (r >= 1 && m < 0.15) return { text: "In and out like a pro, not a drop out of place. You even wash your hands as the cabin shakes.", fx: { bladder, vibe: 3, energy: -1 } };
  if (r >= 1) return { text: "Mission accomplished, though the floor of the lavatory tells a different story. Paper towels were harmed.", fx: { bladder, vibe: -Math.round(4 + 12 * m), energy: -2 } };
  if (m >= 1) return { text: "Turbulence wins. We won't talk about it. You walk back to your seat with great dignity and a damp knee.", fx: { bladder, vibe: -18, energy: -3 } };
  return { text: "A firm knock and a muffled 'are you okay in there?' You leave with the job half done and a long flight still ahead.", fx: { bladder, vibe: -4, energy: -3 } };
}

interface Props { onDone: (text: string, fx: JourneyFx) => void; }

// Hold Space (or the GO button) to go, Left/Right (or drag on the bar) to aim at the target. Turbulence warns, then jolts.
export default function PlaneBathroom({ onDone }: Props) {
  const [phase, setPhase] = useState<"intro" | "play" | "end">("intro");
  const [, setTick] = useState(0);
  const sim = useRef({ aim: 50, relief: 0, mess: 0, t: 0, held: false, left: false, right: false, warn: 0, jolt: 0, nextBump: 2.5, shake: 0, bumps: 0 });
  const doneRef = useRef(false);
  const barRef = useRef<HTMLDivElement>(null);
  const [outcome, setOutcome] = useState<{ text: string; fx: JourneyFx; relief: number; mess: number } | null>(null);

  const finish = () => {
    if (doneRef.current || !outcome) return;
    doneRef.current = true;
    onDone(outcome.text, outcome.fx);
  };

  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const s = sim.current;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      s.t += dt;
      // Aim: your arrows, a slow drift, and the jolts.
      s.aim += ((s.right ? 1 : 0) - (s.left ? 1 : 0)) * STEER * dt;
      s.aim += Math.sin(s.t * 2.1) * 6 * dt + Math.sin(s.t * 5.3) * 4 * dt;
      if (s.warn > 0) { s.warn -= dt; if (s.warn <= 0) { s.jolt = (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 14); s.shake = 0.35; s.bumps++; } }
      if (s.jolt) { const step = s.jolt * Math.min(1, dt * 8); s.aim += step; s.jolt -= step; if (Math.abs(s.jolt) < 0.5) s.jolt = 0; }
      if (s.shake > 0) s.shake -= dt;
      if (s.warn <= 0 && s.t >= s.nextBump) { s.warn = 0.8; s.nextBump = s.t + 2.2 + Math.random() * 2.2; }
      s.aim = Math.max(0, Math.min(100, s.aim));
      const on = Math.abs(s.aim - 50) <= TARGET / 2;
      if (s.held) { if (on) s.relief = Math.min(100, s.relief + GO_RATE * dt); else s.mess = Math.min(100, s.mess + MESS_RATE * dt); }
      if (s.relief >= 100 || s.mess >= 100 || s.t >= LIMIT) {
        setOutcome({ ...planeOutcome(s.relief, s.mess), relief: s.relief, mess: s.mess });
        setPhase("end");
        return;
      }
      setTick(n => n + 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (phase === "intro" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); setPhase("play"); return; }
      if (phase === "end" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); finish(); return; }
      if (phase !== "play") return;
      const s = sim.current;
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); s.held = true; }
      else if (e.key === "ArrowLeft" || e.key === "a") { e.preventDefault(); s.left = true; }
      else if (e.key === "ArrowRight" || e.key === "d") { e.preventDefault(); s.right = true; }
    };
    const up = (e: KeyboardEvent) => {
      const s = sim.current;
      if (e.key === " " || e.key === "Enter") s.held = false;
      else if (e.key === "ArrowLeft" || e.key === "a") s.left = false;
      else if (e.key === "ArrowRight" || e.key === "d") s.right = false;
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    return () => { window.removeEventListener("keydown", down, true); window.removeEventListener("keyup", up, true); };
  });

  const s = sim.current;
  const aimFromPointer = (e: React.PointerEvent) => {
    const r = barRef.current?.getBoundingClientRect();
    if (!r) return;
    sim.current.aim = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
  };
  const b = (c: string): React.CSSProperties => ({ width: "100%", background: "#110c1c", border: `2px solid ${c}`, color: c, padding: "12px 4px", fontSize: 8, fontFamily: FONT, cursor: "pointer", lineHeight: 1.8, userSelect: "none", touchAction: "none" });
  const warn = s.warn > 0;
  const shaking = s.shake > 0;

  return (
    <div data-minigame="plane-bathroom" style={{ transform: shaking ? `translate(${Math.sin(s.t * 90) * 3}px,${Math.cos(s.t * 70) * 3}px)` : undefined }}>
      <div style={{ fontSize: 30, textAlign: "center" }}>🚽</div>
      <div style={{ color: "#ffd84a", fontSize: 9, textAlign: "center", margin: "8px 0 10px", letterSpacing: 2 }}>THE PLANE BATHROOM</div>
      {phase === "intro" && (<>
        <div style={{ color: "#ccc", fontSize: 7, lineHeight: 2, marginBottom: 12 }}>Phone-booth sized. Seatbelt sign is off, for now.</div>
        <div style={{ color: "#8ac", fontSize: 7, lineHeight: 2.2, marginBottom: 14 }}>HOLD SPACE: go<br />◀ ▶: keep your aim on the target<br />TURBULENCE: watch for the warning, then it jolts you</div>
        <button onClick={() => setPhase("play")} style={b("#5ab4ff")}>▶ GO IN (SPACE)</button>
      </>)}
      {phase === "play" && (<>
        <div style={{ color: warn ? "#ff5a7a" : "#555", fontSize: 7, textAlign: "center", height: 12, marginBottom: 6 }}>{warn ? "⚠ TURBULENCE AHEAD ⚠" : `SOMEONE IS WAITING · ${Math.max(0, Math.ceil(LIMIT - s.t))}s`}</div>
        <div ref={barRef} onPointerDown={aimFromPointer} onPointerMove={e => { if (e.buttons) aimFromPointer(e); }} style={{ position: "relative", height: 46, background: "#14102a", border: `2px solid ${warn ? "#ff5a7a" : "#2e2840"}`, marginBottom: 10, touchAction: "none" }}>
          <div style={{ position: "absolute", left: `${50 - TARGET / 2}%`, width: `${TARGET}%`, top: 0, bottom: 0, background: "rgba(62,224,138,0.25)", borderLeft: "2px solid #3ee08a", borderRight: "2px solid #3ee08a" }} />
          <div style={{ position: "absolute", left: `${s.aim}%`, top: 4, bottom: 4, width: 6, marginLeft: -3, background: s.held ? (Math.abs(s.aim - 50) <= TARGET / 2 ? "#3ee08a" : "#ff5a7a") : "#ffd84a" }} />
        </div>
        <div style={{ color: "#777", fontSize: 6, marginBottom: 3 }}>RELIEF</div>
        <div style={{ height: 8, background: "#1a1428", border: "1px solid #2e2840", marginBottom: 8 }}><div style={{ width: `${s.relief}%`, height: "100%", background: "#5ab4ff" }} /></div>
        <div style={{ color: "#777", fontSize: 6, marginBottom: 3 }}>MESS</div>
        <div style={{ height: 8, background: "#1a1428", border: "1px solid #2e2840", marginBottom: 12 }}><div style={{ width: `${s.mess}%`, height: "100%", background: "#ff8c30" }} /></div>
        <button onPointerDown={() => { sim.current.held = true; }} onPointerUp={() => { sim.current.held = false; }} onPointerLeave={() => { sim.current.held = false; }} style={b("#3ee08a")}>HOLD TO GO</button>
        <div style={{ color: "#555", fontSize: 6, textAlign: "center", marginTop: 8 }}>ON A PHONE, DRAG ON THE BAR TO AIM</div>
      </>)}
      {phase === "end" && outcome && (<>
        <div style={{ color: "#ccc", fontSize: 7, lineHeight: 2, marginBottom: 12 }}>{outcome.text}</div>
        <div style={{ color: "#8ac", fontSize: 7, marginBottom: 14 }}>RELIEF {Math.round(outcome.relief)}% · MESS {Math.round(outcome.mess)}%</div>
        <button onClick={finish} style={b("#5ab4ff")}>▶ CONTINUE</button>
      </>)}
    </div>
  );
}
