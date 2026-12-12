import { useEffect, useRef, useState } from "react";
import { cloudEnabled, postFeedback, FeedbackKind, FEEDBACK_MAX } from "../cloud/cloud";
import { OPEN_FEEDBACK, readFeedbackContext } from "../feedback";

const FONT = "'Press Start 2P',monospace";
const KINDS: { id: FeedbackKind; label: string; emoji: string; hint: string }[] = [
  { id: "bug", label: "BUG", emoji: "🐛", hint: "Something broke or looked wrong." },
  { id: "idea", label: "IDEA", emoji: "💡", hint: "Something you'd like in the game." },
  { id: "other", label: "OTHER", emoji: "💬", hint: "Anything else." },
];
const CONTACT_KEY = "fs-contact";

// A small overlay mounted once for the whole app. Opened by the OPEN_FEEDBACK event (title, venue select, pause menu).
export default function FeedbackHost() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("bug");
  const [text, setText] = useState("");
  const [contact, setContact] = useState(() => { try { return localStorage.getItem(CONTACT_KEY) || ""; } catch (e) { return ""; } });
  const [state, setState] = useState<"edit" | "sending" | "sent" | "error">("edit");
  const [err, setErr] = useState("");
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const h = () => { setOpen(true); setState("edit"); setErr(""); };
    window.addEventListener(OPEN_FEEDBACK, h);
    return () => window.removeEventListener(OPEN_FEEDBACK, h);
  }, []);
  useEffect(() => { if (open && state === "edit") setTimeout(() => areaRef.current?.focus(), 50); }, [open, state]);

  if (!open || !cloudEnabled) return null;
  const close = () => { setOpen(false); if (state === "sent") { setText(""); } };
  const send = async () => {
    if (text.trim().length < 3) { setErr("Write a little more first."); return; }
    setState("sending"); setErr("");
    try {
      try { localStorage.setItem(CONTACT_KEY, contact.trim().slice(0, 120)); } catch (e) { /* storage unavailable */ }
      await postFeedback(kind, text, contact, readFeedbackContext());
      setState("sent");
    } catch (e) { setErr((e as Error).message || "Couldn't send. Try again."); setState("error"); }
  };
  // Keep game keys (and the pause menu's Escape) out of the box while typing.
  const stop = (e: React.KeyboardEvent) => { e.stopPropagation(); if (e.key === "Escape") close(); };
  const btn = (c: string, on = true): React.CSSProperties => ({ background: on ? "#1a1228" : "transparent", border: `2px solid ${c}`, color: c, padding: "9px 12px", fontSize: 8, fontFamily: FONT, cursor: "pointer", lineHeight: 1.6 });
  const field: React.CSSProperties = { width: "100%", background: "#111", border: "2px solid #444", color: "#fff", padding: 10, fontSize: 11, fontFamily: "system-ui,sans-serif", boxSizing: "border-box" };

  return (
    <div data-feedback onKeyDown={stop} onKeyUp={e => e.stopPropagation()} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(4,2,12,0.88)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12, fontFamily: FONT }}>
      <div style={{ background: "#0c0816", border: "2px solid #5ab4ff", padding: "20px 18px", maxWidth: 420, width: "100%", maxHeight: "94vh", overflowY: "auto", boxShadow: "0 0 40px #5ab4ff33" }}>
        {state === "sent" ? (<>
          <div style={{ fontSize: 34, textAlign: "center", marginBottom: 8 }}>🙌</div>
          <div style={{ color: "#3ee08a", fontSize: 10, textAlign: "center", marginBottom: 12, letterSpacing: 2 }}>THANKS!</div>
          <div style={{ color: "#ccc", fontSize: 7, lineHeight: 2, marginBottom: 16, textAlign: "center" }}>Got it. Every report gets read.</div>
          <button onClick={close} style={{ ...btn("#5ab4ff"), width: "100%" }}>▶ BACK TO THE GAME</button>
        </>) : (<>
          <div style={{ color: "#5ab4ff", fontSize: 10, textAlign: "center", marginBottom: 4, letterSpacing: 2 }}>SEND FEEDBACK</div>
          <div style={{ color: "#777", fontSize: 6, textAlign: "center", lineHeight: 1.8, marginBottom: 12 }}>WHERE YOU ARE IN THE GAME IS SENT ALONG, SO NO NEED TO EXPLAIN</div>
          <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
            {KINDS.map(k => <button key={k.id} onClick={() => setKind(k.id)} style={{ ...btn(kind === k.id ? "#ffd84a" : "#555", kind === k.id), flex: 1, padding: "8px 2px", fontSize: 7 }}>{k.emoji}<br />{k.label}</button>)}
          </div>
          <div style={{ color: "#777", fontSize: 6, marginBottom: 10 }}>{KINDS.filter(k => k.id === kind)[0].hint}</div>
          <textarea ref={areaRef} value={text} onChange={e => setText(e.target.value.slice(0, FEEDBACK_MAX))} rows={6} placeholder={kind === "bug" ? "What happened? What did you expect?" : kind === "idea" ? "What would make it better?" : "Tell me anything."} style={{ ...field, resize: "vertical", marginBottom: 4 }} />
          <div style={{ color: "#555", fontSize: 6, textAlign: "right", marginBottom: 10 }}>{text.length}/{FEEDBACK_MAX}</div>
          <input value={contact} onChange={e => setContact(e.target.value.slice(0, 120))} placeholder="How to reach you (optional)" style={{ ...field, marginBottom: 12 }} />
          {err && <div style={{ color: "#ff5a7a", fontSize: 7, lineHeight: 1.8, marginBottom: 10 }}>{err}</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={close} style={{ ...btn("#888", false), flex: 1 }}>CANCEL</button>
            <button onClick={send} disabled={state === "sending"} style={{ ...btn("#3ee08a"), flex: 2, opacity: state === "sending" ? 0.6 : 1 }}>{state === "sending" ? "SENDING..." : "▶ SEND"}</button>
          </div>
        </>)}
      </div>
    </div>
  );
}
