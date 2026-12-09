import type { GameSettings } from './types';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType,
  settings: GameSettings,
  gainScale = 0.08,
  endFreq?: number
): void {
  if (!settings.sfxEnabled || settings.masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const volume = (settings.masterVolume / 100) * gainScale;

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Ignore audio context errors in restricted contexts
  }
}

export function playHoverSfx(settings: GameSettings): void {
  playTone(340, 0.05, 'triangle', settings, 0.03, 410);
}

export function playClickSfx(settings: GameSettings): void {
  playTone(480, 0.09, 'triangle', settings, 0.07, 640);
}

export function playPurchaseSfx(settings: GameSettings): void {
  playTone(523.25, 0.11, 'sine', settings, 0.07, 783.99);
}
