import { Component, type ReactNode } from "react";
import { font, palette } from "./theme";

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#07070b",
          color: palette.text,
          font,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 32,
          textAlign: "center",
        }}
      >
        <div>
          <div style={{ fontSize: 36, marginBottom: 20 }}>💥</div>
          <h1 style={{ fontSize: 14, color: palette.red, letterSpacing: 3, marginBottom: 20 }}>
            SOMETHING BROKE
          </h1>
          <p style={{ fontSize: 7, color: palette.dim, lineHeight: 2.2, marginBottom: 28 }}>
            {this.state.error.message}
          </p>
          <button
            onClick={() => {
              this.setState({ error: null });
              window.location.reload();
            }}
            style={{
              background: "transparent",
              border: `2px solid ${palette.orange}`,
              color: palette.orange,
              padding: "12px 28px",
              font,
              fontSize: 9,
              letterSpacing: 2,
              cursor: "pointer",
            }}
          >
            RELOAD
          </button>
        </div>
      </div>
    );
  }
}
