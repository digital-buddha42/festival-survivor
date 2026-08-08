let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let _muted = false;
let _volume = 0.5;

function getCtx(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    masterGain = ctx.createGain();
    masterGain.gain.value = _muted ? 0 : _volume;
    masterGain.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function gain(): GainNode {
  getCtx();
  return masterGain!;
}

export function setMuted(muted: boolean): void {
  _muted = muted;
  if (masterGain) masterGain.gain.value = muted ? 0 : _volume;
}

export function isMuted(): boolean {
  return _muted;
}

export function setVolume(v: number): void {
  _volume = Math.max(0, Math.min(1, v));
  if (masterGain && !_muted) masterGain.gain.value = _volume;
}

export function getVolume(): number {
  return _volume;
}

function osc(
  freq: number,
  duration: number,
  type: OscillatorType = "square",
  vol = 0.3,
  detune = 0,
): void {
  const c = getCtx();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
  o.connect(g);
  g.connect(gain());
  o.start(c.currentTime);
  o.stop(c.currentTime + duration);
}

function noise(duration: number, vol = 0.08): void {
  const c = getCtx();
  const bufferSize = c.sampleRate * duration;
  const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buffer;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
  src.connect(g);
  g.connect(gain());
  src.start();
}

export function playCardAppear(): void {
  osc(880, 0.08, "square", 0.15);
  osc(1320, 0.06, "square", 0.1);
}

export function playChoiceConfirm(): void {
  osc(440, 0.05, "square", 0.12);
  setTimeout(() => osc(660, 0.08, "square", 0.12), 40);
}

export function playDismiss(): void {
  osc(330, 0.06, "triangle", 0.1);
}

export function playPhaseChange(): void {
  osc(330, 0.12, "square", 0.18);
  setTimeout(() => osc(440, 0.12, "square", 0.18), 100);
  setTimeout(() => osc(660, 0.18, "square", 0.2), 200);
}

export function playStatCritical(): void {
  osc(220, 0.1, "sawtooth", 0.12);
  setTimeout(() => osc(200, 0.1, "sawtooth", 0.12), 120);
}

export function playNpcTalk(): void {
  const base = 260 + Math.random() * 80;
  osc(base, 0.04, "square", 0.08);
  setTimeout(() => osc(base + 40, 0.04, "square", 0.08), 50);
  setTimeout(() => osc(base - 20, 0.05, "square", 0.08), 100);
}

export function playItemPickup(): void {
  osc(523, 0.06, "square", 0.14);
  setTimeout(() => osc(659, 0.06, "square", 0.14), 60);
  setTimeout(() => osc(784, 0.1, "square", 0.16), 120);
}

export function playStrike(): void {
  osc(120, 0.2, "sawtooth", 0.25);
  noise(0.15, 0.12);
}

export function playDeath(): void {
  osc(440, 0.15, "square", 0.2);
  setTimeout(() => osc(370, 0.15, "square", 0.2), 150);
  setTimeout(() => osc(311, 0.2, "square", 0.2), 300);
  setTimeout(() => osc(220, 0.4, "sawtooth", 0.15), 450);
}

export function playSurvived(): void {
  osc(523, 0.1, "square", 0.18);
  setTimeout(() => osc(659, 0.1, "square", 0.18), 100);
  setTimeout(() => osc(784, 0.1, "square", 0.18), 200);
  setTimeout(() => osc(1047, 0.25, "square", 0.22), 300);
}

export function playSetBreakStart(): void {
  osc(880, 0.06, "square", 0.2);
  setTimeout(() => osc(880, 0.06, "square", 0.2), 100);
  setTimeout(() => osc(1320, 0.12, "square", 0.22), 200);
}

export function playStep(): void {
  noise(0.03, 0.03);
}

export function playInteract(): void {
  osc(520, 0.06, "triangle", 0.12);
  setTimeout(() => osc(620, 0.08, "triangle", 0.1), 50);
}

export function playBladderWarning(): void {
  osc(180, 0.08, "sine", 0.1);
  setTimeout(() => osc(160, 0.08, "sine", 0.1), 100);
}

export function playAccident(): void {
  osc(300, 0.12, "triangle", 0.12);
  setTimeout(() => osc(220, 0.15, "triangle", 0.12), 120);
  setTimeout(() => noise(0.1, 0.06), 250);
}

export function playMenuClick(): void {
  osc(660, 0.04, "square", 0.08);
}

let ambientSrc: AudioBufferSourceNode | null = null;
let ambientGain: GainNode | null = null;

export function startAmbient(intensity: number): void {
  stopAmbient();
  const c = getCtx();
  const dur = 2;
  const bufSize = c.sampleRate * dur;
  const buffer = c.createBuffer(1, bufSize, c.sampleRate);
  const data = buffer.getChannelData(0);
  let prev = 0;
  for (let i = 0; i < bufSize; i++) {
    prev = prev * 0.97 + (Math.random() * 2 - 1) * 0.03;
    data[i] = prev;
  }
  ambientSrc = c.createBufferSource();
  ambientSrc.buffer = buffer;
  ambientSrc.loop = true;
  ambientGain = c.createGain();
  ambientGain.gain.value = 0.04 * intensity;
  ambientSrc.connect(ambientGain);
  ambientGain.connect(gain());
  ambientSrc.start();
}

export function setAmbientIntensity(intensity: number): void {
  if (ambientGain) ambientGain.gain.value = 0.04 * Math.max(0, Math.min(1, intensity));
}

export function stopAmbient(): void {
  if (ambientSrc) {
    try { ambientSrc.stop(); } catch { /* already stopped */ }
    ambientSrc = null;
  }
  ambientGain = null;
}
