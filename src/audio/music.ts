// Original chiptune soundtrack, synthesized live with Web Audio (no audio files, no licensing).

export type Track = "preshow" | "opener" | "headliner";
export type Sfx = "gulp" | "coin" | "beer" | "whistle" | "wook" | "bump" | "select" | "confirm" | "flush" | "gasp" | "bang" | "fanfare" | "sad" | "phone";

type Note = [number, number, number]; // [16th step in bar, midi, length in 16ths]
type Wave = "pulse25" | "pulse50" | "triangle";

interface Song {
  bpm: number;
  swing: number;
  roots: number[];
  chords: number[][];
  bassPattern: (number | null)[];
  bassLen: number;
  bassGain: number;
  arp: 8 | 16 | null;
  arpGain: number;
  pad: boolean;
  kick: number[];
  snare: number[];
  hats: 0 | 8 | 16;
  lead: Note[][][];
  leadWave: Wave;
  leadGain: number;
  crowd: number;
}

const _ = null;

// Headliner: D mixolydian jam (D – C – G – D), the classic tour-band vamp.
const HEADLINER: Song = {
  bpm: 128, swing: 0.12,
  roots: [38, 36, 43, 38],
  chords: [[62, 66, 69, 74], [60, 64, 67, 72], [59, 62, 67, 71], [62, 66, 69, 74]],
  bassPattern: [0, _, 12, _, 7, _, 0, 12, 0, _, 12, _, 7, _, 10, _],
  bassLen: 2, bassGain: 0.17,
  arp: 16, arpGain: 0.035, pad: false,
  kick: [0, 3, 8, 10], snare: [4, 12], hats: 16,
  leadWave: "pulse25", leadGain: 0.085, crowd: 0.035,
  lead: [
    [
      [[0, 81, 2], [2, 78, 2], [4, 74, 2], [6, 78, 2], [8, 81, 4], [12, 83, 2], [14, 81, 2]],
      [[0, 79, 2], [2, 76, 2], [4, 72, 2], [6, 76, 2], [8, 79, 6], [14, 76, 2]],
      [[0, 86, 3], [3, 83, 1], [4, 79, 2], [6, 83, 2], [8, 86, 2], [10, 84, 2], [12, 83, 2], [14, 81, 2]],
      [[0, 78, 4], [4, 81, 2], [6, 78, 2], [8, 74, 8]],
    ],
    [
      [[0, 86, 2], [2, 84, 1], [3, 81, 1], [4, 78, 2], [6, 81, 2], [8, 86, 2], [10, 88, 2], [12, 90, 4]],
      [[0, 88, 2], [2, 86, 1], [3, 84, 1], [4, 79, 2], [6, 84, 2], [8, 88, 4], [12, 86, 2], [14, 84, 2]],
      [[0, 83, 2], [2, 86, 2], [4, 91, 4], [8, 90, 2], [10, 88, 2], [12, 86, 2], [14, 83, 2]],
      [[0, 81, 2], [2, 83, 2], [4, 81, 2], [6, 78, 2], [8, 81, 8]],
    ],
    [
      [[0, 81, 2], [2, 78, 2], [4, 74, 2], [6, 78, 2], [8, 81, 4], [12, 83, 2], [14, 81, 2]],
      [[0, 79, 2], [2, 76, 2], [4, 72, 2], [6, 76, 2], [8, 79, 6], [14, 76, 2]],
      [[0, 86, 3], [3, 83, 1], [4, 79, 2], [6, 83, 2], [8, 86, 2], [10, 84, 2], [12, 83, 2], [14, 81, 2]],
      [[0, 78, 4], [4, 81, 2], [6, 78, 2], [8, 74, 8]],
    ],
    [
      [[0, 78, 12], [12, 81, 4]],
      [[0, 76, 16]],
      [[0, 79, 8], [8, 83, 8]],
      [[0, 81, 16]],
    ],
  ],
};

// Opener: laid-back A minor groove (Am – F – C – G).
const OPENER: Song = {
  bpm: 108, swing: 0.18,
  roots: [45, 41, 48, 43],
  chords: [[57, 60, 64, 69], [53, 57, 60, 65], [55, 60, 64, 67], [55, 59, 62, 67]],
  bassPattern: [0, _, _, _, 7, _, _, 0, 0, _, _, 0, 7, _, 5, _],
  bassLen: 3, bassGain: 0.16,
  arp: 8, arpGain: 0.04, pad: false,
  kick: [0, 8, 10], snare: [4, 12], hats: 8,
  leadWave: "pulse50", leadGain: 0.06, crowd: 0.04,
  lead: [
    [
      [[0, 76, 4], [4, 74, 2], [6, 72, 2], [8, 69, 8]],
      [[0, 72, 4], [4, 74, 2], [6, 76, 2], [8, 77, 6], [14, 76, 2]],
      [[0, 76, 4], [4, 79, 4], [8, 76, 4], [12, 72, 4]],
      [[0, 74, 8], [8, 71, 4], [12, 74, 4]],
    ],
    [[], [], [], []],
  ],
};

// Pre-show / set break: soft house music over the venue PA.
const PRESHOW: Song = {
  bpm: 84, swing: 0,
  roots: [50, 47, 43, 45],
  chords: [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 61, 64, 69]],
  bassPattern: [0, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _],
  bassLen: 14, bassGain: 0.1,
  arp: 8, arpGain: 0.018, pad: true,
  kick: [], snare: [], hats: 0,
  leadWave: "triangle", leadGain: 0, crowd: 0.07,
  lead: [[[], [], [], []]],
};

const SONGS: Record<Track, Song> = { preshow: PRESHOW, opener: OPENER, headliner: HEADLINER };

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// Each venue plays the same songs in its own key and tempo so nights sound different.
interface Flavor { transpose: number; tempo: number; swing: number; }
const VENUE_FLAVOR: Record<string, Flavor> = {
  diveBar: { transpose: -2, tempo: 0.92, swing: 0.05 },
  theater: { transpose: 0, tempo: 0.96, swing: 0 },
  amphitheater: { transpose: 2, tempo: 1.0, swing: 0 },
  smallFest: { transpose: -3, tempo: 1.04, swing: 0.02 },
  bonnaroo: { transpose: 3, tempo: 1.08, swing: 0 },
  dicks: { transpose: -5, tempo: 0.94, swing: 0.06 },
  dicksAfters: { transpose: -7, tempo: 0.86, swing: 0.12 },
  bonnarooAfters: { transpose: 0, tempo: 0.9, swing: 0.08 },
  smallFestAfters: { transpose: -5, tempo: 0.88, swing: 0.1 },
  roskildeAfters: { transpose: 2, tempo: 0.92, swing: 0.04 },
  roskilde: { transpose: 5, tempo: 1.12, swing: -0.08 },
};
const PLAIN: Flavor = { transpose: 0, tempo: 1, swing: 0 };

export class Music {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muffle: BiquadFilterNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private waves: Partial<Record<Wave, PeriodicWave>> = {};
  private track: Track | null = null;
  private song: Song | null = null;
  private flavor: Flavor = PLAIN;
  private step = 0;
  private nextTime = 0;
  private timer: number | null = null;
  private muted = false;
  private paused = false;

  constructor(muted: boolean) { this.muted = muted; }

  /** Must be called from a user gesture the first time (browser autoplay rules). */
  unlock() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === "suspended" && !this.paused) this.ctx.resume().catch(() => { /* context closed */ });
  }

  isMuted() { return this.muted; }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
    if (this.ctx && this.sfxBus) this.sfxBus.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.05);
  }

  /** One-shot sound effect. Skips the porta-john muffle so it's always crisp. */
  sfx(name: Sfx) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || ctx.state !== "running") return;
    const t = ctx.currentTime + 0.01;
    const bus = this.sfxBus;
    switch (name) {
      case "gulp": [0, 0.1, 0.2].forEach((d, i) => this.blip(430 - i * 50, t + d, 0.08, "triangle", 0.5, 300 - i * 40)); break;
      case "coin": this.blip(988, t, 0.07, "pulse50", 0.22); this.blip(1319, t + 0.07, 0.28, "pulse50", 0.22); break;
      case "beer": this.noiseHit(t, 0.45, 0.25, "highpass", 3500, bus); [0.2, 0.3].forEach((d, i) => this.blip(400 - i * 60, t + d, 0.08, "triangle", 0.45, 300)); break;
      case "whistle": [0, 0.3].forEach(d => this.blip(2100, t + d, 0.22, "triangle", 0.35, 2350, true)); break;
      case "wook": this.blip(230, t, 0.35, "triangle", 0.5, 170); this.blip(200, t + 0.38, 0.45, "triangle", 0.5, 135); break;
      case "bump": this.blip(95, t, 0.08, "triangle", 0.32, 60); break;
      case "select": this.blip(660, t, 0.04, "pulse50", 0.18); break;
      case "confirm": this.blip(880, t, 0.05, "pulse50", 0.2); this.blip(1320, t + 0.05, 0.09, "pulse50", 0.2); break;
      case "flush": {
        const src = ctx.createBufferSource(); src.buffer = this.noise;
        const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.2;
        f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(1600, t + 0.5); f.frequency.exponentialRampToValueAtTime(250, t + 1.4);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.15); g.gain.linearRampToValueAtTime(0.0001, t + 1.5);
        src.connect(f); f.connect(g); g.connect(bus); src.start(t); src.stop(t + 1.6);
        break;
      }
      case "gasp": this.noiseHit(t, 0.3, 0.5, "bandpass", 1800, bus); break;
      case "bang": [0, 0.16, 0.32].forEach(d => this.blip(75, t + d, 0.12, "triangle", 0.8, 50)); break;
      case "fanfare": [72, 76, 79, 84].forEach((m, i) => this.blip(440 * Math.pow(2, (m - 69) / 12), t + i * 0.11, i === 3 ? 0.5 : 0.1, "pulse25", 0.22)); break;
      case "sad": [67, 66, 65, 64].forEach((m, i) => this.blip(440 * Math.pow(2, (m - 69) / 12), t + i * 0.35, i === 3 ? 0.9 : 0.3, "triangle", 0.45, undefined, i === 3)); break;
      case "phone": for (let i = 0; i < 6; i++) this.blip(i % 2 ? 1250 : 1500, t + i * 0.06, 0.05, "pulse50", 0.15); break;
    }
  }

  /** Muffle everything, as if heard through a plastic porta-john wall. */
  setMuffled(m: boolean) {
    if (!this.ctx || !this.muffle) return;
    this.muffle.frequency.setTargetAtTime(m ? 380 : 20000, this.ctx.currentTime, 0.15);
  }

  setVenue(key: string | null) {
    this.flavor = (key && VENUE_FLAVOR[key]) || PLAIN;
  }

  setPaused(p: boolean) {
    this.paused = p;
    if (!this.ctx) return;
    (p ? this.ctx.suspend() : this.ctx.resume()).catch(() => { /* context closed */ });
  }

  setTrack(t: Track | null) {
    if (t === this.track) return;
    const wasLive = this.track === "opener" || this.track === "headliner";
    this.track = t;
    this.song = t ? SONGS[t] : null;
    this.step = 0;
    if (!this.ctx || !this.musicBus || !this.crowdGain) return;
    const now = this.ctx.currentTime;
    this.nextTime = now + 0.08;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(0.0001, now);
    this.musicBus.gain.exponentialRampToValueAtTime(1, now + (t === "preshow" ? 2.5 : 0.6));
    this.crowdGain.gain.setTargetAtTime(this.song ? this.song.crowd : 0, now, 0.8);
    if (t && t !== "preshow" && !wasLive) this.cheer(now + 0.05, 0.3);
  }

  dispose() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    if (this.ctx) this.ctx.close().catch(() => { /* already closed */ });
    this.ctx = null;
  }

  // ─── internals ────────────────────────────────────────────

  private init() {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = "lowpass"; this.muffle.frequency.value = 20000;
    this.master.connect(this.muffle); this.muffle.connect(comp); comp.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.muted ? 0 : 0.5;
    this.sfxBus.connect(comp);

    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    this.waves.pulse25 = this.pulse(0.25);
    this.waves.pulse50 = this.pulse(0.5);

    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = this.song ? this.song.crowd : 0;
    const bed = ctx.createBufferSource();
    bed.buffer = this.noise; bed.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 650; bp.Q.value = 0.6;
    const murmur = ctx.createGain();
    murmur.gain.value = 0.7;
    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.frequency.value = 0.17; lfoDepth.gain.value = 0.3;
    lfo.connect(lfoDepth); lfoDepth.connect(murmur.gain);
    bed.connect(bp); bp.connect(murmur); murmur.connect(this.crowdGain); this.crowdGain.connect(this.master);
    bed.start(); lfo.start();

    this.nextTime = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  private pulse(duty: number): PeriodicWave {
    const ctx = this.ctx as AudioContext;
    const n = 32;
    const real = new Float32Array(n), imag = new Float32Array(n);
    for (let k = 1; k < n; k++) {
      real[k] = Math.sin(2 * Math.PI * k * duty) / (k * Math.PI);
      imag[k] = (1 - Math.cos(2 * Math.PI * k * duty)) / (k * Math.PI);
    }
    return ctx.createPeriodicWave(real, imag);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05;
    while (this.song && this.nextTime < ctx.currentTime + 0.12) {
      this.playStep(this.song, this.step, this.nextTime);
      this.nextTime += 60 / (this.song.bpm * this.flavor.tempo) / 4;
      this.step++;
    }
  }

  private playStep(song: Song, step: number, time: number) {
    const fl = this.flavor;
    const sd = 60 / (song.bpm * fl.tempo) / 4;
    const note = (m: number) => hz(m + fl.transpose);
    const bars = song.roots.length;
    const bar = Math.floor(step / 16) % bars;
    const s = step % 16;
    const phrase = song.lead[Math.floor(step / (16 * bars)) % song.lead.length];
    const t = time + (s % 2 === 1 ? Math.max(0, song.swing + fl.swing) * sd : 0);
    const chord = song.chords[bar];

    if (song.kick.indexOf(s) >= 0) this.kick(t);
    if (song.snare.indexOf(s) >= 0) this.snare(t);
    if (song.hats === 16 || (song.hats === 8 && s % 2 === 0)) this.hat(t, s % 4 === 2 ? 0.06 : 0.03, s === 14);

    const b = song.bassPattern[s];
    if (b !== null && b !== undefined) this.tone(note(song.roots[bar] + b), t, sd * song.bassLen * 0.9, "triangle", song.bassGain);

    if (song.arp && (song.arp === 16 || s % 2 === 0)) {
      const i = song.arp === 16 ? s : s / 2;
      const order = [0, 1, 2, 3, 2, 1];
      const m = chord[order[i % order.length]] + (song.arp === 16 ? 12 : 0);
      this.tone(note(m), t, sd * 0.8, "pulse50", song.arpGain);
    }

    if (song.pad && s === 0) chord.forEach(m => this.padTone(note(m), t, sd * 16));

    if (song.leadGain > 0) {
      for (const n of phrase[bar]) if (n[0] === s) this.tone(note(n[1]), t, n[2] * sd * 0.92, song.leadWave, song.leadGain, n[2] >= 4);
    }

    if ((this.track === "headliner" || this.track === "opener") && step % 128 === 64 && Math.random() < 0.5) this.cheer(t, 0.12);
  }

  private osc(wave: Wave, freq: number, t: number): OscillatorNode {
    const ctx = this.ctx as AudioContext;
    const o = ctx.createOscillator();
    const pw = this.waves[wave];
    if (wave === "triangle" || !pw) o.type = "triangle"; else o.setPeriodicWave(pw);
    o.frequency.setValueAtTime(freq, t);
    return o;
  }

  private tone(freq: number, t: number, dur: number, wave: Wave, gain: number, vibrato = false) {
    const ctx = this.ctx as AudioContext;
    const o = this.osc(wave, freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.setTargetAtTime(gain * 0.7, t + 0.03, 0.08);
    g.gain.setTargetAtTime(0.0001, t + dur, 0.03);
    if (vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(freq * 0.012, t + Math.min(dur, 0.35));
      lfo.connect(depth); depth.connect(o.frequency);
      lfo.start(t); lfo.stop(t + dur + 0.2);
    }
    o.connect(g); g.connect(this.musicBus as GainNode);
    o.start(t); o.stop(t + dur + 0.2);
  }

  private blip(freq: number, t: number, dur: number, wave: Wave, gain: number, slideTo?: number, vibrato = false) {
    const ctx = this.ctx as AudioContext;
    const o = this.osc(wave, freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    if (vibrato) {
      const lfo = ctx.createOscillator(); const depth = ctx.createGain();
      lfo.frequency.value = 9; depth.gain.value = freq * 0.03;
      lfo.connect(depth); depth.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.setTargetAtTime(0.0001, t + dur * 0.8, 0.03);
    o.connect(g); g.connect(this.sfxBus as GainNode);
    o.start(t); o.stop(t + dur + 0.15);
  }

  private padTone(freq: number, t: number, dur: number) {
    const ctx = this.ctx as AudioContext;
    [-6, 6].forEach(det => {
      const o = ctx.createOscillator();
      o.type = "triangle"; o.frequency.value = freq; o.detune.value = det;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.03, t + dur * 0.3);
      g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
      o.connect(g); g.connect(this.musicBus as GainNode);
      o.start(t); o.stop(t + dur * 1.1);
    });
  }

  private noiseHit(t: number, dur: number, gain: number, type: BiquadFilterType, freq: number, dest?: AudioNode) {
    const ctx = this.ctx as AudioContext;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || (this.musicBus as GainNode));
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }

  private kick(t: number) {
    const ctx = this.ctx as AudioContext;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g); g.connect(this.musicBus as GainNode);
    o.start(t); o.stop(t + 0.2);
  }

  private snare(t: number) {
    this.noiseHit(t, 0.16, 0.16, "highpass", 1400);
    this.tone(190, t, 0.05, "triangle", 0.08);
  }

  private hat(t: number, gain: number, open: boolean) {
    this.noiseHit(t, open ? 0.12 : 0.035, gain, "highpass", 7500);
  }

  private cheer(t: number, gain: number) {
    const ctx = this.ctx as AudioContext;
    const src = ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = 1100; f.Q.value = 0.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.5);
    g.gain.linearRampToValueAtTime(gain * 0.6, t + 1.6);
    g.gain.linearRampToValueAtTime(0.0001, t + 3.2);
    src.connect(f); f.connect(g); g.connect(this.master as GainNode);
    src.start(t); src.stop(t + 3.3);
  }
}
