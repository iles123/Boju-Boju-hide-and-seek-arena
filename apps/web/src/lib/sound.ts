const STORAGE_KEY = "boju-boju-sfx";

export type SfxName =
  | "click"
  | "join"
  | "countdown"
  | "hiding"
  | "seeking"
  | "shoot"
  | "hit"
  | "miss"
  | "spot"
  | "lock"
  | "unlock"
  | "whistle"
  | "eliminate"
  | "win"
  | "lose";

let enabled = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) !== "off" : true;
let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  return ctx;
}

export function getSfxEnabled(): boolean {
  return enabled;
}

export function setSfxEnabled(value: boolean): void {
  enabled = value;
  window.localStorage.setItem(STORAGE_KEY, value ? "on" : "off");
}

type Tone = { freq: number; end?: number; duration: number; gain?: number; type?: OscillatorType; delay?: number };

function tone(audio: AudioContext, config: Tone): void {
  const start = audio.currentTime + (config.delay ?? 0);
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = config.type ?? "sine";
  osc.frequency.setValueAtTime(config.freq, start);
  if (config.end) osc.frequency.exponentialRampToValueAtTime(config.end, start + config.duration);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(config.gain ?? 0.08, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + config.duration);
  osc.connect(amp).connect(audio.destination);
  osc.start(start);
  osc.stop(start + config.duration + 0.02);
}

function noise(audio: AudioContext, duration: number, gain: number, freq: number): void {
  const frames = Math.floor(audio.sampleRate * duration);
  const buffer = audio.createBuffer(1, frames, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = freq;
  const amp = audio.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(audio.destination);
  source.start();
}

export function playSfx(name: SfxName): void {
  if (!enabled) return;
  const audio = context();
  if (!audio) return;
  try {
    switch (name) {
      case "click":
        tone(audio, { freq: 620, end: 880, duration: 0.06, gain: 0.035, type: "triangle" });
        break;
      case "join":
        tone(audio, { freq: 440, end: 660, duration: 0.14, gain: 0.06, type: "triangle" });
        tone(audio, { freq: 660, end: 990, duration: 0.16, gain: 0.05, type: "triangle", delay: 0.09 });
        break;
      case "countdown":
        tone(audio, { freq: 880, duration: 0.08, gain: 0.045, type: "square" });
        break;
      case "hiding":
        tone(audio, { freq: 330, end: 660, duration: 0.35, gain: 0.07, type: "sine" });
        break;
      case "seeking":
        tone(audio, { freq: 720, end: 320, duration: 0.42, gain: 0.08, type: "sawtooth" });
        noise(audio, 0.18, 0.045, 1200);
        break;
      case "shoot":
        noise(audio, 0.12, 0.14, 2600);
        tone(audio, { freq: 180, end: 70, duration: 0.13, gain: 0.09, type: "square" });
        break;
      case "hit":
        tone(audio, { freq: 1200, end: 1800, duration: 0.12, gain: 0.075, type: "triangle" });
        tone(audio, { freq: 1800, end: 2400, duration: 0.1, gain: 0.05, type: "sine", delay: 0.07 });
        break;
      case "miss":
        noise(audio, 0.09, 0.06, 900);
        tone(audio, { freq: 240, end: 150, duration: 0.12, gain: 0.04, type: "sine" });
        break;
      case "spot":
        tone(audio, { freq: 980, duration: 0.08, gain: 0.055, type: "sine" });
        tone(audio, { freq: 1320, duration: 0.1, gain: 0.05, type: "sine", delay: 0.09 });
        break;
      case "lock":
        tone(audio, { freq: 420, end: 300, duration: 0.12, gain: 0.05, type: "triangle" });
        break;
      case "unlock":
        tone(audio, { freq: 300, end: 480, duration: 0.12, gain: 0.05, type: "triangle" });
        break;
      case "whistle":
        tone(audio, { freq: 1180, end: 1560, duration: 0.24, gain: 0.07, type: "sine" });
        break;
      case "eliminate":
        noise(audio, 0.22, 0.1, 700);
        tone(audio, { freq: 300, end: 90, duration: 0.28, gain: 0.08, type: "sawtooth" });
        break;
      case "win":
        [523, 659, 784, 1047].forEach((freq, i) => tone(audio, { freq, duration: 0.22, gain: 0.06, type: "triangle", delay: i * 0.11 }));
        break;
      case "lose":
        [392, 330, 262].forEach((freq, i) => tone(audio, { freq, duration: 0.26, gain: 0.06, type: "triangle", delay: i * 0.13 }));
        break;
    }
  } catch {
    return;
  }
}
