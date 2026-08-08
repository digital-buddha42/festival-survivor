import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useGameAudio } from "./audio/useGameAudio";
import { isMuted, setMuted } from "./audio/sfx";
import { PHASE_SECONDS } from "./game/balance";
import { activeCard, choiceEnabled, createRun, reduce } from "./game/engine";
import { addRunToHistory, clearSave, getHistory, hasSave, loadRun, saveRun } from "./game/save";
import { INTERRUPTION_BY_ID } from "./game/setbreak/data";
import { availableErrands } from "./game/setbreak/logic";
import type { Direction, RunState } from "./game/types";
import { EventCardView, ResolutionView } from "./ui/EventCardView";
import { InventoryStrip, LogPanel, PhaseHeader, RunOverScreen, TitleScreen } from "./ui/Screens";
import { SetBreakView } from "./ui/SetBreakView";
import { StatPanel } from "./ui/StatPanel";
import { WorldView } from "./ui/WorldView";
import { font, palette, phaseSky } from "./ui/theme";

const TICK_MS = 250;
const WANDER_MS = 780;

export default function App() {
  const [screen, setScreen] = useState<"title" | "run">("title");
  const [runKey, setRunKey] = useState(0);
  const [resumeState, setResumeState] = useState<RunState | null>(null);
  const [history, setHistory] = useState(getHistory);

  const startRun = useCallback(() => {
    clearSave();
    setResumeState(null);
    setRunKey((k) => k + 1);
    setScreen("run");
  }, []);

  const continueRun = useCallback(() => {
    const saved = loadRun();
    if (!saved) return;
    setResumeState(saved);
    setRunKey((k) => k + 1);
    setScreen("run");
  }, []);

  const onExit = useCallback(() => {
    setResumeState(null);
    setHistory(getHistory());
    setScreen("title");
  }, []);

  if (screen === "title") {
    return (
      <Shell run={null}>
        <TitleScreen
          onStart={startRun}
          onContinue={hasSave() ? continueRun : undefined}
          history={history}
        />
      </Shell>
    );
  }

  return <Run key={runKey} resumeState={resumeState} onExit={onExit} />;
}

const SAVE_INTERVAL_MS = 5000;

function Run({
  resumeState,
  onExit,
}: {
  resumeState: RunState | null;
  onExit: () => void;
}) {
  const [run, dispatch] = useReducer(reduce, resumeState, (saved) => saved ?? createRun());
  const lastPhaseRef = useRef(run.phase);

  useEffect(() => {
    const id = setInterval(() => dispatch({ type: "tick", dt: TICK_MS / 1000 }), TICK_MS);
    return () => clearInterval(id);
  }, []);

  // NPCs drift on their own slower clock, independent of the stat tick.
  useEffect(() => {
    const id = setInterval(() => dispatch({ type: "wanderNpcs" }), WANDER_MS);
    return () => clearInterval(id);
  }, []);

  // Save on phase change; record history when the run ends.
  useEffect(() => {
    if (run.phase !== lastPhaseRef.current) {
      lastPhaseRef.current = run.phase;
      saveRun(run);
    }
  }, [run.phase, run]);

  const recordedRef = useRef(false);
  useEffect(() => {
    if (run.status === "over" && !recordedRef.current) {
      recordedRef.current = true;
      clearSave();
      addRunToHistory(run);
    }
  }, [run.status, run]);

  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    const id = setInterval(() => {
      if (runRef.current.status !== "over") saveRun(runRef.current);
    }, SAVE_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  useGameAudio(run);

  const card = activeCard(run);

  const onMove = useCallback((dir: Direction) => dispatch({ type: "move", dir }), []);
  const onInteract = useCallback(() => dispatch({ type: "interact" }), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (run.status === "over") {
        if (e.key === "Enter" || e.key === " ") onExit();
        return;
      }
      if (e.key === "p" || e.key === "P" || e.key === "Escape") {
        e.preventDefault();
        dispatch({ type: "togglePause" });
        return;
      }
      // Everything below is a game input, and pause means the game isn't
      // listening. Movement is gated separately, inside WorldView.
      if (run.paused) return;
      const br = run.break;
      if (br) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (br.ended) dispatch({ type: "dismiss" });
          else if (!br.busy && !br.interruptionId && br.kind !== "sprint")
            dispatch({ type: "holdPosition" });
          return;
        }
        const index = Number(e.key) - 1;
        if (index < 0) return;
        if (br.interruptionId) {
          const options = INTERRUPTION_BY_ID.get(br.interruptionId)?.choices ?? [];
          if (index < options.length) dispatch({ type: "breakChoice", index });
        } else if (!br.busy) {
          const errands = availableErrands(run);
          if (index < errands.length) {
            dispatch({ type: "startErrand", errandId: errands[index].id });
          }
        }
        return;
      }
      if (run.resolution && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        dispatch({ type: "dismiss" });
        return;
      }
      if (card) {
        const index = Number(e.key) - 1;
        if (index >= 0 && index < card.choices.length && choiceEnabled(run, card.choices[index])) {
          dispatch({ type: "choose", index });
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run, card, onExit]);

  if (run.status === "over") {
    return (
      <Shell run={run}>
        <RunOverScreen run={run} onRestart={onExit} />
      </Shell>
    );
  }

  const phaseProgress = Math.min(1, run.phaseElapsed / PHASE_SECONDS[run.phase]);
  const overlay = card || run.resolution;
  const frozen = Boolean(overlay) || run.paused;

  return (
    <Shell run={run}>
      <div style={{ width: "100%", maxWidth: 1040 }}>
        <PhaseHeader run={run} />
        <div
          style={{
            height: 2,
            background: palette.faint,
            marginBottom: 18,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${phaseProgress * 100}%`,
              background: palette.orange,
              transition: "width 250ms linear",
            }}
          />
        </div>

        <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 520px", minWidth: 320 }}>
            {run.paused && <PauseOverlay onResume={() => dispatch({ type: "togglePause" })} />}
            {run.break ? (
              <SetBreakView
                run={run}
                onErrand={(errandId) => dispatch({ type: "startErrand", errandId })}
                onChoice={(index) => dispatch({ type: "breakChoice", index })}
                onHold={() => dispatch({ type: "holdPosition" })}
                onContinue={() => dispatch({ type: "dismiss" })}
              />
            ) : (
              <div style={{ position: "relative" }}>
                <WorldView run={run} onMove={onMove} onInteract={onInteract} frozen={frozen} />
                {overlay && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "rgba(6,6,11,0.86)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: 14,
                      boxSizing: "border-box",
                      overflowY: "auto",
                    }}
                  >
                    <div style={{ width: "100%" }}>
                      {card && (
                        <EventCardView
                          card={card}
                          enabled={card.choices.map((c) => choiceEnabled(run, c))}
                          onChoose={(index) => dispatch({ type: "choose", index })}
                        />
                      )}
                      {!card && run.resolution && (
                        <ResolutionView
                          text={run.resolution}
                          onDismiss={() => dispatch({ type: "dismiss" })}
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div style={{ flex: "0 1 260px", minWidth: 240, display: "flex", flexDirection: "column", gap: 12 }}>
            <StatPanel stats={run.stats} strikes={run.strikes} bladder={run.bladder} />
            <InventoryStrip
              inventory={run.inventory}
              onUse={(index) => dispatch({ type: "useItem", index })}
            />
            <LogPanel run={run} />
          </div>
        </div>
      </div>
    </Shell>
  );
}

/**
 * Covers the whole viewport rather than just the world pane, so it also holds
 * over a running set break.
 */
function PauseOverlay({ onResume }: { onResume: () => void }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        background: "rgba(5,5,10,0.90)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 22,
      }}
    >
      <div style={{ fontSize: 20, letterSpacing: 5, color: palette.green }}>PAUSED</div>
      <div style={{ fontSize: 7, color: palette.dim, lineHeight: 2.4, textAlign: "center" }}>
        THE BAND WILL WAIT.
        <br />
        SO WILL THE PORTA LINE.
      </div>
      <button
        onClick={onResume}
        style={{
          background: "transparent",
          border: `2px solid ${palette.green}`,
          color: palette.green,
          padding: "12px 28px",
          font,
          fontSize: 9,
          letterSpacing: 2,
          cursor: "pointer",
          marginTop: 6,
        }}
      >
        ▶ RESUME
      </button>
      <div style={{ fontSize: 6, color: palette.faint, letterSpacing: 1 }}>P OR ESC</div>
    </div>
  );
}

function MuteButton() {
  const [muted, setMutedState] = useState(isMuted);
  return (
    <button
      onClick={() => {
        const next = !muted;
        setMuted(next);
        setMutedState(next);
      }}
      title={muted ? "Unmute" : "Mute"}
      style={{
        position: "fixed",
        top: 10,
        right: 10,
        zIndex: 100,
        background: "rgba(8,8,14,0.7)",
        border: `1px solid ${palette.faint}`,
        color: palette.dim,
        font,
        fontSize: 12,
        padding: "6px 8px",
        cursor: "pointer",
        lineHeight: 1,
      }}
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}

function Shell({ run, children }: { run: RunState | null; children: React.ReactNode }) {
  const sky = run ? phaseSky[run.phase] : phaseSky.setOne;
  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        background: sky,
        transition: "background 3s linear",
        font,
        color: palette.text,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "28px 16px",
        boxSizing: "border-box",
      }}
    >
      <MuteButton />
      {children}
    </div>
  );
}
