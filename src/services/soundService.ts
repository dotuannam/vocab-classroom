/**
 * Synthesized classroom sound effects using Web Audio API (works offline, zero external MP3 assets)
 * + English pronunciation using Web Speech API (with optional dictionary audio URL).
 */

let audioCtx: AudioContext | null = null;
let muted = false;

export function setSoundMuted(isMuted: boolean): void {
  muted = isMuted;
}

export function isSoundMuted(): boolean {
  return muted;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  volume = 0.16,
  delaySec = 0,
): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const startTime = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + durationSec + 0.02);
}

export const soundFx = {
  correct() {
    playTone(523.25, 0.12, 'triangle', 0.2, 0); // C5
    playTone(659.25, 0.14, 'triangle', 0.2, 0.09); // E5
    playTone(783.99, 0.22, 'triangle', 0.22, 0.18); // G5
  },
  wrong() {
    playTone(240, 0.16, 'sawtooth', 0.12, 0);
    playTone(185, 0.24, 'sawtooth', 0.12, 0.12);
  },
  tick() {
    playTone(880, 0.05, 'sine', 0.08, 0);
  },
  urgentTick() {
    playTone(1100, 0.07, 'square', 0.1, 0);
  },
  timeUp() {
    playTone(440, 0.18, 'sawtooth', 0.18, 0);
    playTone(349.23, 0.18, 'sawtooth', 0.18, 0.18);
    playTone(261.63, 0.45, 'sawtooth', 0.2, 0.36);
  },
  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      playTone(freq, idx === notes.length - 1 ? 0.38 : 0.14, 'triangle', 0.22, idx * 0.1);
    });
  },
  draw() {
    playTone(480, 0.07, 'sine', 0.12, 0);
    playTone(620, 0.09, 'sine', 0.12, 0.06);
  },
};

export function speakEnglish(word: string, audioUrl?: string): void {
  if (typeof window === 'undefined') return;

  if (audioUrl) {
    const audio = new Audio(audioUrl);
    audio.play().catch(() => {
      speakViaTts(word);
    });
    return;
  }

  speakViaTts(word);
}

function speakViaTts(word: string): void {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = 'en-US';
  utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}
