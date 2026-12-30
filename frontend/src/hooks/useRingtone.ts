import { useEffect, useRef } from 'react';

/**
 * Synthesizes a subtle Web Audio ringtone or outgoing dial tone without external MP3 assets.
 */
export function useRingtone(mode: 'none' | 'incoming' | 'outgoing') {
  const timerRef = useRef<number | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const cleanup = () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };

    if (mode === 'none') {
      cleanup();
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    ctxRef.current = ctx;

    const playTone = (freq: number, duration: number, gainPeak = 0.06) => {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration + 0.02);
    };

    const ring = () => {
      if (mode === 'incoming') {
        playTone(587.33, 0.28, 0.07);
        window.setTimeout(() => playTone(880, 0.35, 0.07), 220);
      } else {
        playTone(440, 0.65, 0.035);
      }
    };

    ring();
    timerRef.current = window.setInterval(ring, mode === 'incoming' ? 2000 : 2800);

    return cleanup;
  }, [mode]);
}
