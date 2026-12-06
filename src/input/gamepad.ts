// Gamepad support: reads a controller with the browser Gamepad API and turns it into the same
// key events the keyboard sends, so every screen (menus, the game, the bathroom minigame) just works.
//
// Standard mapping (Xbox / PlayStation / Switch Pro in "standard" layout):
//   D-pad or left stick -> arrow keys (repeat while held)
//   A (bottom) -> Space      B (right) -> Escape (back / close)
//   X (left)   -> C (cut the bathroom line)      Y (top) -> I (bag)
//   Start -> P (pause)       Select/Back -> M (sound)

type Binding = { key: string; repeat: boolean };
const BUTTONS: Record<number, Binding> = {
  0: { key: " ", repeat: false },
  1: { key: "Escape", repeat: false },
  2: { key: "c", repeat: false },
  3: { key: "i", repeat: false },
  8: { key: "m", repeat: false },
  9: { key: "p", repeat: false },
  12: { key: "ArrowUp", repeat: true },
  13: { key: "ArrowDown", repeat: true },
  14: { key: "ArrowLeft", repeat: true },
  15: { key: "ArrowRight", repeat: true },
};
const FIRST_REPEAT_MS = 280;
const REPEAT_MS = 150;
const STICK = 0.5;

/** Starts polling connected controllers. `target` says where key events go; returns a stop function. */
export function startGamepad(target: () => EventTarget, onConnect?: (connected: boolean) => void): () => void {
  if (typeof navigator === "undefined" || !navigator.getGamepads) return () => { /* no Gamepad API */ };
  const held: Record<string, number> = {}; // key -> time of next repeat (0 = held, no repeat)
  let raf = 0;
  const send = (type: "keydown" | "keyup", key: string) => {
    target().dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
  };
  const poll = () => {
    raf = requestAnimationFrame(poll);
    const pads = navigator.getGamepads();
    const down: Record<string, Binding> = {};
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad || !pad.connected) continue;
      Object.keys(BUTTONS).forEach(k => {
        const b = pad.buttons[+k];
        if (b && b.pressed) down[BUTTONS[+k].key] = BUTTONS[+k];
      });
      const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
      // Only the stronger axis counts, so a diagonal push doesn't walk two ways at once.
      if (Math.max(Math.abs(ax), Math.abs(ay)) > STICK) {
        const key = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? "ArrowRight" : "ArrowLeft") : (ay > 0 ? "ArrowDown" : "ArrowUp");
        down[key] = { key, repeat: true };
      }
    }
    const now = performance.now();
    Object.keys(down).forEach(key => {
      if (held[key] === undefined) {
        send("keydown", key);
        held[key] = down[key].repeat ? now + FIRST_REPEAT_MS : 0;
      } else if (held[key] && now >= held[key]) {
        send("keydown", key);
        held[key] = now + REPEAT_MS;
      }
    });
    Object.keys(held).forEach(key => {
      if (!down[key]) { delete held[key]; send("keyup", key); }
    });
  };
  const connected = () => onConnect && onConnect(true);
  const disconnected = () => onConnect && onConnect(Array.prototype.some.call(navigator.getGamepads(), (p: Gamepad | null) => !!p && p.connected));
  window.addEventListener("gamepadconnected", connected);
  window.addEventListener("gamepaddisconnected", disconnected);
  raf = requestAnimationFrame(poll);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("gamepadconnected", connected);
    window.removeEventListener("gamepaddisconnected", disconnected);
  };
}
