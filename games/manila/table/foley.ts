import { useEffect, useRef } from 'react';
import type { Passage } from './voyage';

export function committed(old: Passage | null, next: Passage) {
  return (
    !!old &&
    old.session === next.session &&
    old.view.revision + 1 === next.view.revision &&
    !old.view.paused &&
    !next.view.paused &&
    old.view.restored === next.view.restored &&
    old.g.voyage === next.g.voyage &&
    JSON.stringify(old.g) !== JSON.stringify(next.g)
  );
}

/** Short, inharmonic impacts made from tapered noise, without a music track. */
function impact(
  audio: AudioContext,
  delay: number,
  freq: number,
  duration: number,
  level: number,
) {
  const samples = Math.ceil(duration * audio.sampleRate);
  const buffer = audio.createBuffer(1, samples, audio.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 343;
  for (let i = 0; i < samples; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] =
      (seed / 2147483648 - 1) *
      Math.exp((-5.7 * i) / samples) *
      Math.min(1, i / 32);
  }
  const voice = audio.createBufferSource();
  voice.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 1.9;
  const gain = audio.createGain();
  gain.gain.value = level;
  voice.connect(filter);
  filter.connect(gain);
  gain.connect(audio.destination);
  voice.start(audio.currentTime + delay);
  voice.onended = () => {
    voice.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
}

export function useFoley(p: Passage, muted: boolean) {
  const sound = useRef<AudioContext | null>(null);
  const previous = useRef<Passage | null>(null);
  useEffect(() => {
    if (muted || !window.AudioContext) return;
    const lift = () => {
      try {
        const a = (sound.current ??= new AudioContext());
        if (a.state === 'suspended') void a.resume().catch(() => undefined);
      } catch {
        /* The table also works without Web Audio. */
      }
    };
    window.addEventListener('pointerdown', lift, true);
    window.addEventListener('keydown', lift, true);
    return () => {
      window.removeEventListener('pointerdown', lift, true);
      window.removeEventListener('keydown', lift, true);
      const a = sound.current;
      sound.current = null;
      if (a) void a.close().catch(() => undefined);
    };
  }, [muted]);
  useEffect(() => {
    const last = previous.current;
    previous.current = p;
    const audio = sound.current;
    if (
      muted ||
      !last ||
      !committed(last, p) ||
      document.hidden ||
      audio?.state !== 'running'
    )
      return;
    try {
      if (p.g.movement > last.g.movement) {
        for (let i = 0; i < 5; i++)
          impact(
            audio,
            i * 0.052,
            1000 + (i % 3) * 514,
            0.092,
            0.34 - i * 0.027,
          );
        impact(audio, 0.07, 457, 0.46, 0.32);
      }
      if (p.result && !last.result) {
        for (let i = 0; i < 7; i++)
          impact(audio, 0.22 + i * 0.029, 3690 + (i % 4) * 228, 0.107, 0.21);
      } else if (
        last.g.phase === 'auction' &&
        (p.g.phase !== 'auction' || p.g.auction.bid > last.g.auction.bid)
      ) {
        impact(audio, 0.032, 473, 0.17, 0.85);
        impact(audio, 0.037, 1914, 0.071, 0.23);
      } else if (last.g.phase === 'board' || last.g.phase === 'place') {
        impact(audio, 0.023, 959, 0.17, 0.46);
        impact(audio, 0.099, 1408, 0.074, 0.2);
      } else impact(audio, 0.013, 2781, 0.11, 0.23);
    } catch {
      /* Audio never controls the rule transition. */
    }
  }, [p, muted]);
}
