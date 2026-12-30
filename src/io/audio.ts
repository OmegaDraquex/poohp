// Pure TypeScript zero-asset Web Audio synthesizer.
// Pre-renders warm woody/ceramic AudioBuffers in memory on unlock (0 KB asset payload),
// with 8-voice cap, DynamicsCompressorNode, ±1.2% pitch micro-jitter, iOS "interrupted" recovery,
// and warm woody G4 -> B4 -> D5 -> G5 clear cadence.

export type SfxKind =
  | 'footstep'
  | 'jump'
  | 'land'
  | 'grab'
  | 'release'
  | 'pull'
  | 'push'
  | 'blocked'
  | 'rewind'
  | 'switch'
  | 'warp'
  | 'win';

const SAMPLE_RATE = 44100;
const MAX_VOICES = 8;

function applyOnePoleLowpass(buf: Float32Array, cutoffHz: number): void {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / SAMPLE_RATE;
  const a = dt / (rc + dt);
  let y = 0;
  for (let i = 0; i < buf.length; i++) {
    y += a * (buf[i]! - y);
    buf[i] = y;
  }
}

function applyFadeOut(buf: Float32Array, fadeSec: number): void {
  const n = Math.min(buf.length, Math.floor(fadeSec * SAMPLE_RATE));
  const start = buf.length - n;
  for (let i = 0; i < n; i++) {
    const frac = i / Math.max(1, n - 1);
    buf[start + i]! *= 0.5 * (1 + Math.cos(Math.PI * frac));
  }
}

function addRoomReflection(buf: Float32Array): void {
  const wet = new Float32Array(buf);
  applyOnePoleLowpass(wet, 1800);
  const d1 = Math.floor(0.052 * SAMPLE_RATE);
  const d2 = Math.floor(0.086 * SAMPLE_RATE);
  for (let i = 0; i < buf.length; i++) {
    if (i >= d1) buf[i]! += wet[i - d1]! * 0.14;
    if (i >= d2) buf[i]! += wet[i - d2]! * 0.06;
  }
}

function normalizePeak(buf: Float32Array, peakTarget: number): void {
  let maxAbs = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]!);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs > 1e-6) {
    const scale = peakTarget / maxAbs;
    for (let i = 0; i < buf.length; i++) buf[i]! *= scale;
  }
}

function synthWoodyNote(freq: number, durSec: number, peak = 0.52): Float32Array {
  const len = Math.floor(durSec * SAMPLE_RATE);
  const out = new Float32Array(len);
  const detune = Math.min(1.5, Math.max(0.35, freq * 0.004));
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const attack = 1 - Math.exp(-t / 0.006);
    const env = attack * Math.exp(-t * 5.8);
    // Warm woody/marimba body (fundamental + soft 2nd & transient 3rd)
    const f1 = Math.sin(2 * Math.PI * (freq + detune) * t) + Math.sin(2 * Math.PI * (freq - detune) * t);
    const f2 = 0.2 * Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t * 16);
    const f3 = 0.06 * Math.sin(2 * Math.PI * freq * 3 * t) * Math.exp(-t * 36);
    out[i] = (f1 * 0.5 + f2 + f3) * env;
  }
  applyOnePoleLowpass(out, 2600);
  applyFadeOut(out, Math.min(0.12, durSec * 0.3));
  normalizePeak(out, peak);
  return out;
}

function synthSweepThud(
  startHz: number,
  endHz: number,
  durSec: number,
  decayRate: number,
  cutoffHz: number,
  peak: number,
): Float32Array {
  const len = Math.floor(durSec * SAMPLE_RATE);
  const out = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = Math.pow(t / durSec, 0.75);
    const hz = startHz + (endHz - startHz) * p;
    phase += (2 * Math.PI * hz) / SAMPLE_RATE;
    const env = (1 - Math.exp(-t / 0.003)) * Math.exp(-t * decayRate);
    out[i] = (Math.sin(phase) + 0.18 * Math.sin(2 * phase) * Math.exp(-t * 32)) * env;
  }
  applyOnePoleLowpass(out, cutoffHz);
  applyFadeOut(out, Math.min(0.06, durSec * 0.35));
  normalizePeak(out, peak);
  return out;
}

function synthClearCadence(): Float32Array {
  // Warm woody G4 -> B4 -> D5 -> G5 clear fanfare (strictly no whistle/trill chimes)
  const freqs = [392.0, 493.88, 587.33, 783.99];
  const stepSec = 0.095;
  const noteDur = 0.68;
  const totalSec = stepSec * (freqs.length - 1) + noteDur + 0.12;
  const out = new Float32Array(Math.floor(totalSec * SAMPLE_RATE));

  freqs.forEach((f, idx) => {
    const note = synthWoodyNote(f, noteDur, 0.55);
    const offset = Math.floor(idx * stepSec * SAMPLE_RATE);
    for (let i = 0; i < note.length && offset + i < out.length; i++) {
      out[offset + i]! += note[i]! * 0.7;
    }
  });
  addRoomReflection(out);
  applyOnePoleLowpass(out, 2800);
  applyFadeOut(out, 0.18);
  normalizePeak(out, 0.62);
  return out;
}

export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<SfxKind, AudioBuffer>();
  private activeVoices = 0;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 0.85, this.ctx.currentTime);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Must be called inside a user gesture to satisfy iOS Safari & Chrome autoplay policies. */
  unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.85;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 6;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.ctx = ctx;
      this.masterGain = master;
      this.bakeAllBuffers(ctx);
    }

    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      void this.ctx.resume().catch(() => {});
    }
  }

  pause(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  private toAudioBuffer(ctx: AudioContext, samples: Float32Array): AudioBuffer {
    const ab = ctx.createBuffer(1, samples.length, SAMPLE_RATE);
    ab.getChannelData(0).set(samples);
    return ab;
  }

  private bakeAllBuffers(ctx: AudioContext): void {
    const add = (kind: SfxKind, data: Float32Array) => {
      this.buffers.set(kind, this.toAudioBuffer(ctx, data));
    };

    // Ceramic tap / warm woody Foley
    add('footstep', synthSweepThud(240, 120, 0.055, 52, 900, 0.24));
    add('jump', synthSweepThud(220, 440, 0.14, 18, 1800, 0.36));
    add('land', synthSweepThud(160, 88, 0.09, 34, 720, 0.38));
    add('grab', synthWoodyNote(330, 0.11, 0.42));
    add('release', synthWoodyNote(262, 0.09, 0.32));
    add('pull', synthSweepThud(310, 460, 0.12, 22, 2200, 0.48)); // Detent snap at tick 10
    add('push', synthSweepThud(380, 250, 0.12, 22, 1800, 0.45));
    add('blocked', synthSweepThud(145, 88, 0.22, 18, 700, 0.46)); // Muted wooden thunk
    add('rewind', synthWoodyNote(440, 0.07, 0.3));
    add('switch', synthWoodyNote(523.25, 0.28, 0.52));
    add('warp', synthSweepThud(392, 784, 0.22, 12, 2600, 0.48));
    add('win', synthClearCadence());
  }

  play(kind: SfxKind, volume = 1.0): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.activeVoices >= MAX_VOICES) return;
    const buffer = this.buffers.get(kind);
    if (!buffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    // Organic ±1.2% pitch micro-jitter on repetitive gameplay Foley
    if (kind !== 'win') {
      src.playbackRate.value = 0.988 + Math.random() * 0.024;
    }

    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(this.masterGain);

    this.activeVoices++;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      src.disconnect();
      gain.disconnect();
    };
    src.start();
  }
}
