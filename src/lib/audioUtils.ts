// Web Audio API helpers — minimal sound effects, no external assets.

let ctx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  try {
    if (typeof window === "undefined") return null;
    const AC: typeof AudioContext | undefined =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(opts: {
  freq: number | [number, number];
  duration: number;
  volume: number;
  startAt?: number;
  type?: OscillatorType;
}) {
  const c = getCtx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = opts.type ?? "sine";
    const start = c.currentTime + (opts.startAt ?? 0);
    const end = start + opts.duration;
    if (Array.isArray(opts.freq)) {
      osc.frequency.setValueAtTime(opts.freq[0], start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(opts.freq[1], 1), end);
    } else {
      osc.frequency.setValueAtTime(opts.freq, start);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(opts.volume, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(c.destination);
    osc.start(start);
    osc.stop(end + 0.02);
  } catch {
    /* ignore */
  }
}

export function playDrawCard() {
  tone({ freq: 800, duration: 0.05, volume: 0.3 });
}
export function playPass() {
  tone({ freq: 400, duration: 0.05, volume: 0.2 });
}
export function playReveal() {
  tone({ freq: [800, 200], duration: 0.4, volume: 0.3 });
}
export function playWin() {
  tone({ freq: 523, duration: 0.1, volume: 0.3, startAt: 0 });
  tone({ freq: 659, duration: 0.1, volume: 0.3, startAt: 0.1 });
  tone({ freq: 784, duration: 0.1, volume: 0.3, startAt: 0.2 });
}
export function playLose() {
  tone({ freq: [400, 150], duration: 0.3, volume: 0.2 });
}
