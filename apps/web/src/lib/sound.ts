let context: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!("AudioContext" in window) && !("webkitAudioContext" in window)) return null;
  if (!context) {
    const Constructor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Constructor) return null;
    context = new Constructor();
  }
  if (context.state === "suspended") void context.resume();
  return context;
}

function noise(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

function impulse(ctx: AudioContext, duration = 0.06, volume = 0.06, frequency = 180) {
  const now = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = noise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = 0.9;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(now);
  source.stop(now + duration + 0.02);
}

function tone(
  ctx: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  volume = 0.035,
  type: OscillatorType = "sine",
) {
  const now = ctx.currentTime + start;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.03);
}

export type SoundKind = "move" | "capture" | "check" | "success" | "error" | "select" | "star" | "gameover";

export function playSound(kind: SoundKind, enabled = true) {
  if (!enabled) return;
  try {
    const ctx = getContext();
    if (!ctx) return;
    switch (kind) {
      case "move":
        impulse(ctx, 0.045, 0.055, 210);
        tone(ctx, 180, 0, 0.04, 0.018, "triangle");
        break;
      case "capture":
        impulse(ctx, 0.09, 0.09, 150);
        tone(ctx, 92, 0, 0.09, 0.04, "sine");
        break;
      case "check":
        tone(ctx, 420, 0, 0.09, 0.025, "triangle");
        tone(ctx, 560, 0.07, 0.12, 0.02, "triangle");
        break;
      case "select":
        impulse(ctx, 0.025, 0.022, 380);
        break;
      case "success":
        [392, 523.25, 659.25].forEach((frequency, index) => tone(ctx, frequency, index * 0.07, 0.18, 0.032, "triangle"));
        break;
      case "star":
        [659.25, 880, 1174.66].forEach((frequency, index) => tone(ctx, frequency, index * 0.06, 0.2, 0.022, "sine"));
        break;
      case "error":
        tone(ctx, 196, 0, 0.12, 0.04, "sawtooth");
        tone(ctx, 146.83, 0.08, 0.16, 0.03, "triangle");
        break;
      case "gameover":
        [261.63, 329.63, 392, 523.25].forEach((frequency, index) => tone(ctx, frequency, index * 0.1, 0.32, 0.028, "triangle"));
        break;
    }
  } catch {
    // Audio is a garnish, never a blocker.
  }
}
