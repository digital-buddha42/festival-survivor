import { useCallback, useEffect, useReducer, useState } from "react";
import { PHASE_SECONDS } from "./game/balance";
import { activeCard, choiceEnabled, createRun, reduce } from "./game/engine";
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

export default function App() {
  const [screen, setScreen] = useState<"title" | "run">("title");
  const [runKey, setRunKey] = useState(0);

  const startRun = useCallback(() => {
    setRunKey((k) => k + 1);
    setScreen("run");
  }, []);

  if (screen === "title") {
    return (
      <Shell run={null}>
        <TitleScreen onStart={startRun} />
      </Shell>
    );
  }

  return <Run key={runKey} onExit={() => setScreen("title")} />;
}

function Run({ onExit }: { onExit: () => void }) {
  const [run, dispatch] = useReducer(reduce, undefined, () => createRun());

  useEffect(() => {
    const id = setInterval(() => dispatch({ type: "tick", dt: TICK_MS / 1000 }), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const card = activeCard(run);

  const onMove = useCallback((dir: Direction) => dispatch({ type: "move", dir }), []);
  const onInteract = useCallback(() => dispatch({ type: "interact" }), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (run.status === "over") {
        if (e.key === "Enter" || e.key === " ") onExit();
        return;
      }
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
                <WorldView
                  run={run}
                  onMove={onMove}
                  onInteract={onInteract}
                  frozen={Boolean(overlay)}
                />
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
            <StatPanel stats={run.stats} strikes={run.strikes} />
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
      {children}
    </div>
  );
}
