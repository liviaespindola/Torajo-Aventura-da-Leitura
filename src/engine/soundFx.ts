// Efeitos sonoros gentis sintetizados localmente via Web Audio API (sem arquivos externos)

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      ctx = new AudioCtx();
    }
  }
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function playTone(freq: number, startOffset: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.08) {
  const audio = getCtx();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime + startOffset);
  gain.gain.setValueAtTime(0.001, audio.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(gainVal, audio.currentTime + startOffset + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(audio.currentTime + startOffset);
  osc.stop(audio.currentTime + startOffset + duration + 0.02);
}

export const soundFx = {
  playSuccessChime() {
    playTone(523.25, 0, 0.14, 'triangle', 0.1);
    playTone(659.25, 0.09, 0.16, 'triangle', 0.1);
    playTone(783.99, 0.18, 0.24, 'triangle', 0.11);
  },
  playCoinChime() {
    playTone(987.77, 0, 0.09, 'sine', 0.08);
    playTone(1318.51, 0.07, 0.18, 'sine', 0.09);
  },
  playGentleTryAgain() {
    playTone(349.23, 0, 0.14, 'sine', 0.06);
    playTone(329.63, 0.1, 0.16, 'sine', 0.05);
  },
  playLevelComplete() {
    playTone(523.25, 0, 0.12, 'triangle', 0.1);
    playTone(659.25, 0.1, 0.12, 'triangle', 0.1);
    playTone(783.99, 0.2, 0.14, 'triangle', 0.1);
    playTone(1046.5, 0.32, 0.34, 'triangle', 0.12);
  },
};
