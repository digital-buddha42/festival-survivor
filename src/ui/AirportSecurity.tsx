import { useEffect, useRef, useState } from "react";
import { JourneyFx } from "../travel";

const FONT = "'Press Start 2P',monospace";

type Where = "tray" | "bag" | "bin";
interface Item { emoji: string; name: string; where: Where; }
// Shoes, belt, laptop and jacket go in the tray. Liquids go in the bin. Everything else stays in the bag.
const ITEMS: Item[] = [
  { emoji: "👟", name: "SHOES", where: "tray" }, { emoji: "🧥", name: "JACKET", where: "tray" },
  { emoji: "💻", name: "LAPTOP", where: "tray" }, { emoji: "🤠", name: "COWBOY HAT", where: "tray" },
  { emoji: "🥾", name: "BOOTS", where: "tray" }, { emoji: "⌚", name: "WATCH", where: "tray" },
  { emoji: "💧", name: "FULL WATER BOTTLE", where: "bin" }, { emoji: "🧴", name: "BIG SUNSCREEN", where: "bin" },
  { emoji: "🥤", name: "LARGE SODA", where: "bin" }, { emoji: "🍶", name: "FLASK OF SOMETHING", where: "bin" },
  { emoji: "🔌", name: "CHARGER", where: "bag" }, { emoji: "🧦", name: "SPARE SOCKS", where: "bag" },
  { emoji: "🥜", name: "TRAIL MIX", where: "bag" }, { emoji: "🪩", name: "GLOW STICKS", where: "bag" },
  { emoji: "📖", name: "PAPERBACK", where: "bag" }, { emoji: "🎟️", name: "TICKET", where: "bag" },
];
const ROUNDS = 8;
const WHERE_NAME: Record<Where, string> = { tray: "TRAY", bag: "BAG", bin: "BIN" };

function deal(): Item[] {
  const pool = ITEMS.slice();
  const out: Item[] = [];
  while (out.length < ROUNDS && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}

/** Turns mistakes into how the screening goes. */
export function securityOutcome(mistakes: number): { text: string; fx: JourneyFx } {
  if (mistakes === 0) return { text: "Clean sweep. The agent waves you through with a nod, and you even get a seat at the gate.", fx: { vibe: 5, energy: -2 } };
  if (mistakes <= 2) return { text: "A couple of fumbles and a grumpy 'sir, the tray please.' You get through, a bit flustered.", fx: { vibe: -3, energy: -4 } };
  return { text: "Secondary screening. A glove, a swab and a lot of questions about the glow sticks. You miss the first boarding group.", fx: { vibe: -10, energy: -8 } };
}

interface Props { onDone: (text: string, fx: JourneyFx) => void; }

// Sort each item as it rolls past. Left/A = tray, Right/D = bag, Down/S = bin. Space starts.
export default function AirportSecurity({ onDone }: Props) {
  const [phase, setPhase] = useState<"intro" | "play" | "end">("intro");
  const [items] = useState<Item[]>(deal);
  const [i, setI] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [flash, setFlash] = useState<{ ok: boolean; msg: string } | null>(null);
  const [pct, setPct] = useState(100);
  const startedRef = useRef(0);
  const lockRef = useRef(false);
  const doneRef = useRef(false);

  const secs = (n: number) => Math.max(2.2, 4 - n * 0.22);
  const answer = (w: Where | null) => {
    if (phase !== "play" || lockRef.current || i >= items.length) return;
    const it = items[i];
    const ok = w === it.where;
    lockRef.current = true;
    setMistakes(m => m + (ok ? 0 : 1));
    setFlash({ ok, msg: ok ? "NICE" : w ? `WRONG: ${it.name} GOES IN THE ${WHERE_NAME[it.where]}` : `TOO SLOW: ${WHERE_NAME[it.where]}` });
    setTimeout(() => {
      setFlash(null);
      lockRef.current = false;
      if (i + 1 >= items.length) setPhase("end"); else { setI(i + 1); startedRef.current = performance.now(); }
    }, ok ? 280 : 700);
  };

  // Countdown for the current item.
  useEffect(() => {
    if (phase !== "play") return;
    startedRef.current = performance.now();
    const id = window.setInterval(() => {
      if (lockRef.current) return;
      const t = (performance.now() - startedRef.current) / 1000;
      const left = 1 - t / secs(i);
      setPct(Math.max(0, left * 100));
      if (left <= 0) answer(null);
    }, 50);
    return () => window.clearInterval(id);
  });

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (phase === "intro" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); setPhase("play"); return; }
      if (phase === "end" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); finish(); return; }
      if (phase !== "play") return;
      if (e.key === "ArrowLeft" || e.key === "a") { e.preventDefault(); answer("tray"); }
      else if (e.key === "ArrowRight" || e.key === "d") { e.preventDefault(); answer("bag"); }
      else if (e.key === "ArrowDown" || e.key === "s") { e.preventDefault(); answer("bin"); }
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  });

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    const o = securityOutcome(mistakes);
    onDone(o.text, o.fx);
  };

  const b = (c: string): React.CSSProperties => ({ flex: 1, background: "#110c1c", border: `2px solid ${c}`, color: c, padding: "12px 4px", fontSize: 8, fontFamily: FONT, cursor: "pointer", lineHeight: 1.8 });
  const it = items[Math.min(i, items.length - 1)];

  return (
    <div data-minigame="airport">
      <div style={{ fontSize: 30, textAlign: "center" }}>🛂</div>
      <div style={{ color: "#ffd84a", fontSize: 9, textAlign: "center", margin: "8px 0 10px", letterSpacing: 2 }}>SECURITY LINE</div>
      {phase === "intro" && (<>
        <div style={{ color: "#ccc", fontSize: 7, lineHeight: 2, marginBottom: 12 }}>The belt is moving. Sort each item as it comes:</div>
        <div style={{ color: "#8ac", fontSize: 7, lineHeight: 2.2, marginBottom: 14 }}>
          ◀ TRAY: shoes, jackets, laptops, hats<br />▶ BAG: chargers, socks, snacks, tickets<br />▼ BIN: any liquid or flask
        </div>
        <button onClick={() => setPhase("play")} style={b("#5ab4ff")}>▶ START (SPACE)</button>
      </>)}
      {phase === "play" && (<>
        <div style={{ color: "#777", fontSize: 6, textAlign: "center", marginBottom: 6 }}>ITEM {Math.min(i + 1, items.length)} OF {items.length} · MISTAKES {mistakes}</div>
        <div style={{ height: 8, background: "#1a1428", border: "1px solid #2e2840", marginBottom: 12 }}><div style={{ width: `${pct}%`, height: "100%", background: pct > 40 ? "#3ee08a" : "#ff5a7a" }} /></div>
        <div style={{ textAlign: "center", padding: "14px 0", background: "#14102a", border: `2px solid ${flash ? (flash.ok ? "#3ee08a" : "#ff5a7a") : "#2e2840"}`, marginBottom: 12 }}>
          <div style={{ fontSize: 44 }}>{it.emoji}</div>
          <div style={{ color: "#fff", fontSize: 8, marginTop: 6 }}>{it.name}</div>
          <div style={{ color: flash && !flash.ok ? "#ff5a7a" : "#3ee08a", fontSize: 6, height: 12, marginTop: 8 }}>{flash ? flash.msg : ""}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => answer("tray")} style={b("#ffd84a")}>◀<br />TRAY</button>
          <button onClick={() => answer("bin")} style={b("#ff8c30")}>▼<br />BIN</button>
          <button onClick={() => answer("bag")} style={b("#5ab4ff")}>▶<br />BAG</button>
        </div>
      </>)}
      {phase === "end" && (<>
        <div style={{ color: "#ccc", fontSize: 7, lineHeight: 2, marginBottom: 12 }}>{securityOutcome(mistakes).text}</div>
        <div style={{ color: "#8ac", fontSize: 7, marginBottom: 14 }}>{items.length - mistakes} OF {items.length} CORRECT</div>
        <button onClick={finish} style={b("#5ab4ff")}>▶ CONTINUE</button>
      </>)}
    </div>
  );
}
