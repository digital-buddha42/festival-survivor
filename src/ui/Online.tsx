import { useEffect, useState } from "react";
import { ScoreRow, fetchTop, postScore, getNick, setNick, cleanNick, nickProblem, NICK_MAX, getPlayerCode, prettyCode, normalizeCode, validCode } from "../cloud/cloud";

const FONT = "'Press Start 2P',monospace";
const page: React.CSSProperties = { width: "100%", minHeight: "100vh", background: "#0a0a0a", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: FONT, padding: 20 };
const btn = (c: string): React.CSSProperties => ({ background: "transparent", border: `2px solid ${c}`, color: c, padding: "10px 18px", fontSize: 9, fontFamily: FONT, cursor: "pointer" });
const input: React.CSSProperties = { background: "#111", border: "2px solid #444", color: "#fff", padding: "10px 12px", fontSize: 10, fontFamily: FONT, width: "100%", textTransform: "uppercase", textAlign: "center", letterSpacing: 2 };

export interface BoardVenue { key: string; name: string; emoji: string; }

// Top scores for each venue. Left/right (or the arrows) switch venues, Esc goes back.
export function LeaderboardScreen({ venues, startKey, onBack }: { venues: BoardVenue[]; startKey?: string; onBack: () => void }) {
  const [idx, setIdx] = useState(Math.max(0, venues.findIndex(v => v.key === startKey)));
  const [rows, setRows] = useState<ScoreRow[] | null>(null);
  const [err, setErr] = useState("");
  const me = cleanNick(getNick());
  const v = venues[idx];
  useEffect(() => {
    let live = true;
    setRows(null); setErr("");
    fetchTop(v.key, 20).then(r => { if (live) setRows(r || []); }).catch(e => { if (live) setErr(e.message || "Couldn't load scores."); });
    return () => { live = false; };
  }, [v.key]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "d") { e.preventDefault(); setIdx(i => (i + 1) % venues.length); }
      else if (e.key === "ArrowLeft" || e.key === "a") { e.preventDefault(); setIdx(i => (i + venues.length - 1) % venues.length); }
      else if (e.key === "Escape" || e.key === "Enter") { e.preventDefault(); onBack(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [venues.length, onBack]);
  return (
    <div style={page} data-screen="leaderboard">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');`}</style>
      <h2 style={{ color: "#ffd84a", fontSize: 14, marginBottom: 6, textShadow: "0 0 10px #ffd84a" }}>🏆 LEADERBOARD</h2>
      <p style={{ color: "#555", fontSize: 7, marginBottom: 18 }}>BEST HEADY SCORE PER VENUE</p>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
        <button aria-label="Previous venue" onClick={() => setIdx(i => (i + venues.length - 1) % venues.length)} style={btn("#888")}>◀</button>
        <div style={{ color: "#00ff88", fontSize: 10, minWidth: 220, textAlign: "center", lineHeight: 1.6 }}>{v.emoji} {v.name}</div>
        <button aria-label="Next venue" onClick={() => setIdx(i => (i + 1) % venues.length)} style={btn("#888")}>▶</button>
      </div>
      <div style={{ width: "100%", maxWidth: 380, minHeight: 240, border: "2px solid #333", padding: "12px 16px", background: "#0d0d0d" }}>
        {err && <div style={{ color: "#ff6060", fontSize: 8, lineHeight: 2 }}>{err}</div>}
        {!err && rows === null && <div style={{ color: "#666", fontSize: 8 }}>LOADING…</div>}
        {!err && rows && rows.length === 0 && <div style={{ color: "#666", fontSize: 8, lineHeight: 2 }}>NO SCORES YET.<br />FINISH A NIGHT HERE AND BE FIRST.</div>}
        {rows && rows.map((r, i) => {
          const mine = !!me && r.nickname === me;
          return <div key={i} data-row style={{ display: "flex", justifyContent: "space-between", fontSize: 8, lineHeight: 2.2, color: mine ? "#00ff88" : i === 0 ? "#ffd84a" : i < 3 ? "#ddd" : "#999" }}>
            <span>{String(i + 1).padStart(2, " ")}. {r.nickname}</span><span>{r.heady}</span>
          </div>;
        })}
      </div>
      <button onClick={onBack} style={{ ...btn("#aaa"), marginTop: 20 }}>⇐ BACK</button>
    </div>
  );
}

// After a night: pick a nickname and post the Heady score.
export function ScorePanel({ venueKey, heady, steps, onView }: { venueKey: string; heady: number; steps: number; onView?: () => void }) {
  const [nick, setNickState] = useState(() => cleanNick(getNick()));
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [msg, setMsg] = useState("");
  const send = async () => {
    if (state === "sending") return;
    const bad = nickProblem(nick);
    if (bad) { setMsg(bad); return; }
    const n = cleanNick(nick).trim();
    setState("sending"); setMsg("");
    try {
      const r = await postScore(venueKey, n, heady, steps);
      setNick(n); setNickState(n);
      setState("done");
      setMsg(`POSTED! RANK #${r.rank} HERE (YOUR BEST: ${r.best})`);
    } catch (e: any) {
      setState("idle");
      setMsg(e && e.message ? e.message : "Couldn't post your score.");
    }
  };
  return (
    <div data-panel="score" style={{ width: "100%", maxWidth: 300, marginBottom: 22, padding: "12px 16px", border: "2px solid #ffd84a", textAlign: "center" }}>
      <div style={{ color: "#ffd84a", fontSize: 7, letterSpacing: 2, marginBottom: 10 }}>🏆 POST TO THE LEADERBOARD</div>
      {state !== "done" && <>
        <input aria-label="Nickname" value={nick} maxLength={NICK_MAX} placeholder="NICKNAME" autoComplete="off" spellCheck={false}
          onChange={e => { setNickState(cleanNick(e.target.value)); setMsg(""); }}
          onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") send(); }} style={input} />
        <button onClick={send} disabled={state === "sending"} style={{ ...btn("#ffd84a"), marginTop: 10, fontSize: 8 }}>{state === "sending" ? "POSTING…" : `POST ${heady} HEADY`}</button>
      </>}
      {state === "done" && onView && <button onClick={onView} style={{ ...btn("#00ff88"), marginTop: 10, fontSize: 8 }}>VIEW LEADERBOARD</button>}
      {msg && <div data-msg style={{ color: state === "done" ? "#00ff88" : "#ff8080", fontSize: 7, lineHeight: 2, marginTop: 10 }}>{msg}</div>}
    </div>
  );
}

// Your sync code, plus a box to type a code from another device.
export function SyncScreen({ on, busy, message, onTurnOn, onAdopt, onBack }: {
  on: boolean; busy: boolean; message: string; onTurnOn: () => void; onAdopt: (code: string) => void; onBack: () => void;
}) {
  const [entry, setEntry] = useState("");
  const code = getPlayerCode();
  const norm = normalizeCode(entry);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); onBack(); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onBack]);
  return (
    <div style={page} data-screen="sync">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');`}</style>
      <h2 style={{ color: "#60f0ff", fontSize: 14, marginBottom: 8, textShadow: "0 0 10px #60f0ff" }}>☁ SYNC</h2>
      <p style={{ color: "#666", fontSize: 7, lineHeight: 2, marginBottom: 20, textAlign: "center", maxWidth: 360 }}>PLAY ON YOUR PHONE AND YOUR LAPTOP WITH THE SAME PROGRESS, CHARACTER AND RUN. NO ACCOUNT NEEDED: A CODE IS ALL IT TAKES.</p>
      <div style={{ width: "100%", maxWidth: 360, border: "2px solid #333", padding: 16, marginBottom: 16, textAlign: "center" }}>
        <div style={{ color: "#60f0ff", fontSize: 7, letterSpacing: 2, marginBottom: 10 }}>YOUR CODE</div>
        <div data-code style={{ color: "#fff", fontSize: 13, letterSpacing: 2, marginBottom: 12 }}>{prettyCode(code)}</div>
        {on
          ? <div style={{ color: "#00ff88", fontSize: 7, lineHeight: 2 }}>SYNC IS ON. TYPE THIS CODE INTO YOUR OTHER DEVICE. KEEP IT PRIVATE: ANYONE WITH IT CAN LOAD YOUR SAVE.</div>
          : <button onClick={onTurnOn} disabled={busy} style={btn("#60f0ff")}>{busy ? "WORKING…" : "TURN ON SYNC"}</button>}
      </div>
      <div style={{ width: "100%", maxWidth: 360, border: "2px solid #333", padding: 16, marginBottom: 16, textAlign: "center" }}>
        <div style={{ color: "#ffb040", fontSize: 7, letterSpacing: 2, marginBottom: 10 }}>ALREADY HAVE A CODE?</div>
        <input aria-label="Sync code" value={entry} placeholder="XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} maxLength={14}
          onChange={e => setEntry(e.target.value)} onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter" && validCode(norm)) onAdopt(norm); }} style={input} />
        <button onClick={() => onAdopt(norm)} disabled={busy || !validCode(norm)} style={{ ...btn(validCode(norm) ? "#ffb040" : "#444"), marginTop: 10, fontSize: 8 }}>LOAD THAT SAVE</button>
        <div style={{ color: "#666", fontSize: 6, lineHeight: 1.8, marginTop: 8 }}>YOUR PROGRESS MERGES WITH THE SAVE. THE OTHER DEVICE'S CHARACTER AND CREW WIN.</div>
      </div>
      {message && <div data-msg style={{ color: /^(OK|✅)/.test(message) ? "#00ff88" : "#ff8080", fontSize: 7, lineHeight: 2, marginBottom: 12, maxWidth: 360, textAlign: "center" }}>{message}</div>}
      <button onClick={onBack} style={btn("#aaa")}>⇐ BACK</button>
    </div>
  );
}
