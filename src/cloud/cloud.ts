import { mergeCareer } from "../badges";
// Online features: a per-venue leaderboard and a "sync code" that carries your progress between devices.
// Backed by Supabase through plain REST calls to Postgres functions (see supabase/setup.sql). No accounts:
// every device gets a random player code, and entering the same code on another device shares the save.
// Configure with REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY at build time; without them the
// online buttons simply don't show.

const URL_BASE = (process.env.REACT_APP_SUPABASE_URL || "").replace(/\/+$/, "");
const ANON_KEY = process.env.REACT_APP_SUPABASE_ANON_KEY || "";
export const cloudEnabled = !!URL_BASE && !!ANON_KEY;

const PLAYER_KEY = "fs-player";
const SYNC_KEY = "fs-sync-on";
const NICK_KEY = "fs-nick";
export const RUN_KEY = "fs-run-v1";

// ─── Player code ───────────────────────────────────────────
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
const CODE_RE = /^[A-HJ-NP-Z2-9]{12}$/;
export function normalizeCode(s: string): string { return s.toUpperCase().replace(/[^A-Z0-9]/g, ""); }
export function validCode(s: string): boolean { return CODE_RE.test(s); }
export const prettyCode = (c: string) => c.replace(/(.{4})(?=.)/g, "$1-");
function makeCode(): string {
  const bytes = new Uint8Array(12);
  try { crypto.getRandomValues(bytes); } catch (e) { for (let i = 0; i < 12; i++) bytes[i] = Math.floor(Math.random() * 256); }
  let out = "";
  for (let i = 0; i < 12; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}
export function getPlayerCode(): string {
  try {
    const c = localStorage.getItem(PLAYER_KEY);
    if (c && validCode(c)) return c;
    const n = makeCode();
    localStorage.setItem(PLAYER_KEY, n);
    return n;
  } catch (e) { return makeCode(); }
}
export function setPlayerCode(c: string) { try { localStorage.setItem(PLAYER_KEY, c); } catch (e) { /* storage unavailable */ } }
export const syncOn = () => { try { return localStorage.getItem(SYNC_KEY) === "1"; } catch (e) { return false; } };
export const setSyncOn = (on: boolean) => { try { localStorage.setItem(SYNC_KEY, on ? "1" : "0"); } catch (e) { /* storage unavailable */ } };
export const getNick = () => { try { return localStorage.getItem(NICK_KEY) || ""; } catch (e) { return ""; } };
export const setNick = (n: string) => { try { localStorage.setItem(NICK_KEY, n); } catch (e) { /* storage unavailable */ } };

// ─── Nicknames ─────────────────────────────────────────────
export const NICK_MIN = 2;
export const NICK_MAX = 10;
// Long words are caught anywhere inside the nickname (after un-leeting); short ones only as a whole word.
const BAD_INSIDE = ["fuck", "shit", "cunt", "nigg", "fagg", "bitch", "whore", "slut", "rape", "rapist", "nazi", "hitler", "kike", "spic", "chink", "retard", "tranny", "pussy", "penis", "vagina", "dildo", "boob", "blowjob", "cock", "dick", "porn", "molest", "pedo", "kkk", "jizz", "twat", "wank", "bastard", "asshole"];
const BAD_WORD = ["ass", "cum", "fag", "tit", "tits", "sex", "anal", "dyke", "coon", "gook", "paki", "homo", "nig", "piss", "damn", "crap", "fu", "wtf", "stfu", "kys"];
const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s", "!": "i", "|": "i" };
export function cleanNick(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9 _.-]/g, "").replace(/\s+/g, " ").slice(0, NICK_MAX);
}
export function nickProblem(raw: string): string | null {
  const nick = cleanNick(raw).trim();
  if (nick.length < NICK_MIN) return `Nickname needs ${NICK_MIN}-${NICK_MAX} letters or numbers.`;
  const norm = nick.toLowerCase().replace(/[0-9@$!|]/g, c => LEET[c] || c);
  const letters = norm.replace(/[^a-z]/g, "");
  const squeezed = letters.replace(/(.)\1+/g, "$1"); // "fuuuck" -> "fuck"
  for (const w of BAD_INSIDE) { if (letters.indexOf(w) >= 0 || squeezed.indexOf(w) >= 0) return "Keep it friendly: pick another nickname."; }
  const tokens = norm.split(/[^a-z]+/).filter(Boolean);
  for (const t of tokens) { if (BAD_WORD.indexOf(t) >= 0 || BAD_WORD.indexOf(t.replace(/(.)\1+/g, "$1")) >= 0) return "Keep it friendly: pick another nickname."; }
  if (!/[A-Z0-9]/.test(nick)) return "Use at least one letter or number.";
  return null;
}

// ─── REST calls ────────────────────────────────────────────
async function rpc<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  if (!cloudEnabled) throw new Error("Online features aren't set up.");
  let res: Response;
  try {
    res = await fetch(`${URL_BASE}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
      body: JSON.stringify(body),
    });
  } catch (e) { throw new Error("Can't reach the server. Check your connection."); }
  if (!res.ok) {
    let msg = "";
    try { const j = await res.json(); msg = String(j.message || ""); } catch (e) { /* not json */ }
    throw new Error(msg && msg.length < 120 ? msg : `Server said no (${res.status}).`);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export interface ScoreRow { nickname: string; heady: number; }
export const fetchTop = (venue: string, limit = 20) => rpc<ScoreRow[]>("top_scores", { p_venue: venue, p_limit: limit });
export const postScore = (venue: string, nickname: string, heady: number, steps: number) =>
  rpc<{ rank: number; best: number }>("submit_score", { p_player: getPlayerCode(), p_venue: venue, p_nick: nickname, p_heady: Math.round(heady), p_steps: Math.round(steps) });

// ─── Feedback ──────────────────────────────────────────────
export type FeedbackKind = "bug" | "idea" | "other";
export const FEEDBACK_MAX = 1500;
export const postFeedback = (kind: FeedbackKind, message: string, contact: string, context: Record<string, unknown>) =>
  rpc<void>("submit_feedback", { p_player: getPlayerCode(), p_kind: kind, p_message: message.trim().slice(0, FEEDBACK_MAX), p_contact: contact.trim().slice(0, 120), p_context: context });

// ─── Cloud save ────────────────────────────────────────────
export interface CloudSave {
  updatedAt: number;
  save: { rep: number; best: Record<string, number>; crew: string[]; xp: number; avatar?: string; bathroom?: string; outfit?: unknown; wardrobe?: string[]; posters?: string[]; belt?: string[]; career?: unknown };
  run: unknown | null; // the run checkpoint (see App.tsx RunCheckpoint), or null
}
export const pushSave = (data: CloudSave) => rpc<null>("put_save", { p_code: getPlayerCode(), p_data: data });
export const pullSave = (code: string) => rpc<CloudSave | null>("get_save", { p_code: code });

// ─── Merging two saves ─────────────────────────────────────
// Progress only goes up (rep, XP, best scores), so those take the larger value. The "who you are" bits
// (character, crew) and the run checkpoint take whichever side was saved last.
export interface RunTomb { cleared: true; savedAt: number; }
export function mergeSaves(local: CloudSave, cloud: CloudSave | null, preferCloud: boolean): CloudSave {
  if (!cloud || !cloud.save) return local;
  const best: Record<string, number> = { ...local.save.best };
  Object.keys(cloud.save.best || {}).forEach(k => { best[k] = Math.max(best[k] || 0, Number(cloud.save.best[k]) || 0); });
  const cloudNewer = preferCloud || (cloud.updatedAt || 0) > (local.updatedAt || 0);
  const who = cloudNewer ? cloud.save : local.save;
  const at = (r: unknown) => (r && typeof r === "object" && Number((r as any).savedAt)) || 0;
  const run = at(cloud.run) > at(local.run) ? cloud.run : local.run;
  return {
    updatedAt: Math.max(local.updatedAt || 0, cloud.updatedAt || 0, 0),
    save: {
      rep: Math.max(local.save.rep, Number(cloud.save.rep) || 0),
      xp: Math.max(local.save.xp, Number(cloud.save.xp) || 0),
      best,
      crew: (who.crew && who.crew.length ? who.crew : local.save.crew.length ? local.save.crew : cloud.save.crew || []).slice(0, 4),
      avatar: who.avatar || local.save.avatar || cloud.save.avatar,
      bathroom: who.bathroom || local.save.bathroom || cloud.save.bathroom,
      outfit: who.outfit || local.save.outfit || cloud.save.outfit,
      belt: who.belt || local.save.belt || cloud.save.belt,
      career: mergeCareer(local.save.career, cloud.save.career),
      posters: (local.save.posters || []).concat((cloud.save.posters || []).filter(id => (local.save.posters || []).indexOf(id) < 0)).slice(0, 8),
      wardrobe: (local.save.wardrobe || []).concat((cloud.save.wardrobe || []).filter(id => (local.save.wardrobe || []).indexOf(id) < 0)),
    },
    run: run ?? null,
  };
}
