import { ERRAND_BY_ID, INTERRUPTION_BY_ID } from "../game/setbreak/data";
import {
  availableErrands,
  breakLabel,
  canAfford,
  displayedSeconds,
} from "../game/setbreak/logic";
import type { BreakState } from "../game/setbreak/types";
import type { RunState } from "../game/types";
import { font, palette } from "./theme";

function timerColor(seconds: number): string {
  if (seconds <= 15) return palette.red;
  if (seconds <= 35) return palette.orange;
  return palette.green;
}

function Clock({ br }: { br: BreakState }) {
  const shown = displayedSeconds(br);
  const color = timerColor(shown);
  const urgent = shown <= 15;
  return (
    <div style={{ textAlign: "center", marginBottom: 18 }}>
      <div style={{ fontSize: 6, color: palette.dim, letterSpacing: 3, marginBottom: 10 }}>
        {breakLabel(br).emoji} {breakLabel(br).label} · BAND RETURNS IN
      </div>
      <div
        style={{
          fontSize: 44,
          color,
          letterSpacing: 3,
          textShadow: `0 0 26px ${color}`,
          animation: urgent ? "pulse 620ms infinite" : undefined,
        }}
      >
        {Math.floor(shown / 60)}:{String(Math.floor(shown % 60)).padStart(2, "0")}
      </div>
    </div>
  );
}

function BusyBar({ br }: { br: BreakState }) {
  if (!br.busy) return null;
  const errand = ERRAND_BY_ID.get(br.busy.errandId);
  const total = errand?.seconds ?? br.busy.remaining;
  const progress = 1 - br.busy.remaining / total;
  return (
    <div
      style={{
        border: `1px solid ${palette.panelEdge}`,
        background: "#0c0c14",
        padding: 14,
        marginBottom: 12,
      }}
    >
      <div style={{ fontSize: 7, color: palette.text, marginBottom: 10 }}>
        {errand?.emoji} {errand?.label}… {Math.ceil(br.busy.remaining)}s
      </div>
      <div style={{ height: 6, background: "#08080c", border: `1px solid ${palette.faint}` }}>
        <div
          style={{
            height: "100%",
            width: `${Math.max(0, Math.min(1, progress)) * 100}%`,
            background: palette.blue,
            transition: "width 250ms linear",
          }}
        />
      </div>
    </div>
  );
}

export function SetBreakView({
  run,
  onErrand,
  onChoice,
  onHold,
  onContinue,
}: {
  run: RunState;
  onErrand: (id: string) => void;
  onChoice: (index: number) => void;
  onHold: () => void;
  onContinue: () => void;
}) {
  const br = run.break!;
  const def = breakLabel(br);
  const interruption = br.interruptionId ? INTERRUPTION_BY_ID.get(br.interruptionId) : null;

  if (br.ended) {
    return (
      <div style={{ border: `2px solid ${palette.purple}`, background: "#0c0c14", padding: 24 }}>
        <div style={{ fontSize: 12, color: palette.purple, letterSpacing: 2, marginBottom: 16 }}>
          🌌 SECOND SET
        </div>
        <p style={{ fontSize: 8, color: palette.text, lineHeight: 2.2, margin: "0 0 20px" }}>
          {run.log[0]?.text}
        </p>
        <button
          autoFocus
          onClick={onContinue}
          style={{
            width: "100%",
            background: "transparent",
            border: `1px solid ${palette.purple}`,
            color: palette.purple,
            padding: 12,
            font,
            fontSize: 8,
            cursor: "pointer",
          }}
        >
          CONTINUE ⏎
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        border: `2px solid ${timerColor(displayedSeconds(br))}`,
        background: "#0c0c14",
        padding: 22,
        transition: "border-color 500ms",
      }}
    >
      <Clock br={br} />

      {br.kind === "sprint" && (
        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 6,
              color: palette.dim,
              marginBottom: 6,
            }}
          >
            <span>🚨 TO THE OTHER STAGE</span>
            <span>{Math.ceil(br.yardsLeft)} YARDS</span>
          </div>
          <div style={{ height: 10, background: "#08080c", border: `1px solid ${palette.faint}` }}>
            <div
              style={{
                height: "100%",
                width: `${(1 - br.yardsLeft / (def.distance ?? 1)) * 100}%`,
                background: palette.orange,
                transition: "width 300ms linear",
              }}
            />
          </div>
        </div>
      )}

      {!interruption && !br.busy && (
        <p style={{ fontSize: 8, color: "#9a9ab0", lineHeight: 2.1, margin: "0 0 18px" }}>
          {br.doneErrands.length === 0 ? def.intro : (br.flash ?? def.intro)}
        </p>
      )}

      <BusyBar br={br} />

      {interruption ? (
        <div
          style={{
            border: `1px solid ${palette.red}`,
            background: "#140a0d",
            padding: 18,
            animation: "cardIn 180ms ease-out",
          }}
        >
          <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
            <span style={{ fontSize: 26 }}>{interruption.emoji}</span>
            <span style={{ fontSize: 10, color: palette.red, lineHeight: 1.8 }}>
              {interruption.title}
            </span>
          </div>
          <p style={{ fontSize: 8, color: "#9a9ab0", lineHeight: 2.1, margin: "0 0 16px" }}>
            {interruption.body}
          </p>
          <div style={{ fontSize: 6, color: palette.red, marginBottom: 10, letterSpacing: 1 }}>
            ⏱ THE CLOCK IS STILL RUNNING
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {interruption.choices.map((c, i) => (
              <button
                key={c.label}
                onClick={() => onChoice(i)}
                style={{
                  textAlign: "left",
                  background: "transparent",
                  border: `1px solid ${palette.panelEdge}`,
                  color: palette.text,
                  padding: "11px 13px",
                  font,
                  fontSize: 8,
                  cursor: "pointer",
                  lineHeight: 1.9,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                  <span>{c.label}</span>
                  <span style={{ color: c.seconds > 15 ? palette.red : palette.dim }}>
                    −{c.seconds}s
                  </span>
                </div>
                {c.hint && (
                  <div style={{ fontSize: 6, color: palette.dim, marginTop: 5 }}>{c.hint}</div>
                )}
              </button>
            ))}
          </div>
        </div>
      ) : (
        !br.busy && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {availableErrands(run).map((errand) => {
              const ok = canAfford(run, errand);
              const tooSlow = errand.seconds > displayedSeconds(br);
              return (
                <button
                  key={errand.id}
                  disabled={!ok}
                  onClick={() => onErrand(errand.id)}
                  style={{
                    textAlign: "left",
                    background: "transparent",
                    border: `1px solid ${ok ? palette.panelEdge : "#16161e"}`,
                    color: ok ? palette.text : palette.faint,
                    padding: "11px 13px",
                    font,
                    fontSize: 8,
                    cursor: ok ? "pointer" : "not-allowed",
                    lineHeight: 1.9,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <span>
                      {errand.emoji} {errand.label}
                    </span>
                    <span style={{ color: tooSlow ? palette.red : palette.dim }}>
                      {errand.seconds}s
                    </span>
                  </div>
                  <div style={{ fontSize: 6, color: palette.dim, marginTop: 5 }}>
                    {ok ? errand.blurb : "not enough cash"}
                  </div>
                </button>
              );
            })}

            {br.kind !== "sprint" && (
              <button
                onClick={onHold}
                style={{
                  textAlign: "left",
                  background: "transparent",
                  border: `1px solid ${palette.green}`,
                  color: palette.green,
                  padding: "11px 13px",
                  font,
                  fontSize: 8,
                  cursor: "pointer",
                  lineHeight: 1.9,
                  marginTop: 4,
                }}
              >
                <div>🏃 Hold your spot</div>
                <div style={{ fontSize: 6, color: palette.dim, marginTop: 5 }}>
                  bank the rest of the clock as vibe
                </div>
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
}
