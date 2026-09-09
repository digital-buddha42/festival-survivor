import type { EventCard } from "../game/events/types";
import { flavorColor, font, palette } from "./theme";

const FLAVOR_LABEL = {
  bit: "A BIT",
  clutch: "CLUTCH",
  trap: "CAREFUL",
  gamble: "GAMBLE",
} as const;

export function EventCardView({
  card,
  enabled,
  onChoose,
}: {
  card: EventCard;
  enabled: boolean[];
  onChoose: (index: number) => void;
}) {
  const accent = flavorColor[card.flavor];
  return (
    <div
      style={{
        background: "#0c0c14",
        border: `2px solid ${accent}`,
        boxShadow: `0 0 40px ${accent}22`,
        padding: 22,
        animation: "cardIn 220ms ease-out",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 14, marginBottom: 14 }}>
        <div style={{ fontSize: 34, lineHeight: 1 }}>{card.emoji}</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 6, color: accent, letterSpacing: 2, marginBottom: 6 }}>
            {FLAVOR_LABEL[card.flavor]}
          </div>
          <div style={{ fontSize: 11, color: palette.text, lineHeight: 1.7 }}>{card.title}</div>
        </div>
      </div>

      <p style={{ fontSize: 8, color: "#9a9ab0", lineHeight: 2.1, margin: "0 0 20px" }}>
        {card.body}
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {card.choices.map((choice, i) => {
          const ok = enabled[i];
          return (
            <button
              key={choice.label}
              disabled={!ok}
              onClick={() => onChoose(i)}
              style={{
                textAlign: "left",
                background: "transparent",
                border: `1px solid ${ok ? palette.panelEdge : "#16161e"}`,
                color: ok ? palette.text : palette.faint,
                padding: "12px 14px",
                font,
                fontSize: 8,
                lineHeight: 1.9,
                cursor: ok ? "pointer" : "not-allowed",
                transition: "border-color 150ms, background 150ms",
              }}
              onMouseEnter={(e) => {
                if (ok) {
                  e.currentTarget.style.borderColor = accent;
                  e.currentTarget.style.background = `${accent}0d`;
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = ok ? palette.panelEdge : "#16161e";
                e.currentTarget.style.background = "transparent";
              }}
            >
              <div>{choice.label}</div>
              {choice.hint && (
                <div style={{ fontSize: 6, color: ok ? palette.dim : palette.faint, marginTop: 5 }}>
                  {ok ? choice.hint : "can't right now"}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ResolutionView({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  return (
    <div
      style={{
        background: "#0c0c14",
        border: `2px solid ${palette.panelEdge}`,
        padding: 22,
        animation: "cardIn 200ms ease-out",
      }}
    >
      <p style={{ fontSize: 8, color: palette.text, lineHeight: 2.2, margin: "0 0 20px" }}>{text}</p>
      <button
        autoFocus
        onClick={onDismiss}
        style={{
          width: "100%",
          background: "transparent",
          border: `1px solid ${palette.green}`,
          color: palette.green,
          padding: "12px",
          font,
          fontSize: 8,
          cursor: "pointer",
          letterSpacing: 1,
        }}
      >
        CONTINUE ⏎
      </button>
    </div>
  );
}
