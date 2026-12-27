import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useSoundVolume, type GameClient } from '@tablemax/web-host';

type RoomTone = NonNullable<NonNullable<GameClient['table']>['ambience']>;
const changes = 'tablemax:environment';
const memory = new Map<string, string>();
function subscribe(onChange: () => void) {
  window.addEventListener(changes, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(changes, onChange);
    window.removeEventListener('storage', onChange);
  };
}
function read(key: string) {
  if (memory.has(key)) return memory.get(key);
  try {
    return window.localStorage.getItem(key);
  } catch {
    return undefined;
  }
}
function write(key: string, v: string) {
  try {
    window.localStorage.setItem(key, v);
    memory.delete(key);
  } catch {
    memory.set(key, v);
  }
  window.dispatchEvent(new Event(changes));
}
export function environmentLevel(raw: string | null | undefined) {
  if (!raw?.trim()) return 24;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n) : 24;
}
export function useEnvironment(host: boolean) {
  const key = 'tablemax-environment-v1-' + (host ? 'host' : 'player');
  const enabled = useSyncExternalStore(
    subscribe,
    () => {
      const value = read(key);
      return value === 'on' || (value !== 'off' && host);
    },
    () => host,
  );
  const level = useSyncExternalStore(
    subscribe,
    () => environmentLevel(read(key + '-volume')),
    () => 24,
  );
  return {
    enabled,
    level,
    toggle: () => write(key, enabled ? 'off' : 'on'),
    change: (n: number) => write(key + '-volume', String(n)),
  };
}

// Non-musical room tone. Shape independent bands of air and occasional
// surface sounds without sampling moves, cards, votes or opponent state.
const profiles: Record<
  RoomTone,
  readonly [number, number, number, number, number]
> = {
  harbor: [210, 1060, 7, 0.85, 0.16],
  desert: [375, 1460, 11, 0.62, 0.015],
  grove: [510, 3100, 6, 0.48, 0.09],
  hearth: [124, 1660, 5, 0.37, 1.6],
  grid: [115, 560, 12, 0.44, 0.025],
  gallery: [320, 740, 9, 0.2, 0.055],
  felt: [192, 1090, 15, 0.16, 0.035],
  circuit: [160, 510, 4, 0.7, 0.009],
};
function makeRoom(ctx: AudioContext, profile: RoomTone) {
  const mix = ctx.createGain();
  mix.gain.value = 0;
  mix.connect(ctx.destination);
  const [low, high, period, swell, detail] = profiles[profile];
  const noise = ctx.createBuffer(1, 48000, 16000),
    data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  for (const [index, freq] of [low, high].entries()) {
    const source = ctx.createBufferSource(),
      color = ctx.createBiquadFilter(),
      amp = ctx.createGain();
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = index ? 1.13 : 0.81;
    color.type = 'bandpass';
    color.frequency.value = freq;
    color.Q.value = profile === 'grid' ? 3 : 0.75;
    const base = index ? 0.085 : 0.43;
    amp.gain.value = base;
    const wind = ctx.createOscillator(),
      windDepth = ctx.createGain();
    wind.frequency.value = (index ? 1.43 : 1) / period;
    windDepth.gain.value = swell * base;
    wind.connect(windDepth).connect(amp.gain);
    wind.start();
    source.connect(color).connect(amp).connect(mix);
    source.start(0, index);
  }
  function accent() {
    if (ctx.state !== 'running' || Math.random() > detail * 0.5) return;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = high * (0.55 + Math.random());
    const t = ctx.currentTime;
    const tail = profile === 'hearth' ? 0.026 : 0.19;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + tail);
    source.connect(filter).connect(gain).connect(mix);
    source.start(t, Math.random());
    source.stop(t + tail + 0.01);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }
  const clock = window.setInterval(accent, 510);
  return {
    gain: mix.gain,
    stop: () => {
      clearInterval(clock);
      mix.disconnect();
    },
  };
}
function visibility(fn: () => void) {
  document.addEventListener('visibilitychange', fn);
  return () => document.removeEventListener('visibilitychange', fn);
}
export function useRoomTone(
  profile: RoomTone | undefined,
  host: boolean,
  allowed: boolean,
  identity: string | undefined,
) {
  const { enabled, level } = useEnvironment(host);
  const [volume] = useSoundVolume();
  const visible = useSyncExternalStore(
    visibility,
    () => !document.hidden,
    () => false,
  );
  const active = visible && enabled && allowed && volume > 0 && level > 0;
  const output = useRef<{ ctx: AudioContext; gain: AudioParam } | null>(null);
  useEffect(() => {
    if (!active || !profile || !window.AudioContext) return;
    let ctx: AudioContext | undefined,
      room: ReturnType<typeof makeRoom> | undefined;
    const resume = () => {
      if (ctx && ctx.state !== 'running' && ctx.state !== 'closed')
        void ctx.resume().catch(() => {});
    };
    try {
      ctx = new AudioContext();
      room = makeRoom(ctx, profile);
      output.current = { ctx, gain: room.gain };
      window.addEventListener('pointerdown', resume, true);
      window.addEventListener('keydown', resume, true);
    } catch {
      if (ctx) void ctx.close().catch(() => {});
      return;
    }
    return () => {
      window.removeEventListener('pointerdown', resume, true);
      window.removeEventListener('keydown', resume, true);
      output.current = null;
      room?.stop();
      if (ctx) void ctx.close().catch(() => {});
    };
  }, [active, profile, identity]);
  useEffect(() => {
    const bus = output.current;
    if (bus)
      bus.gain.setTargetAtTime(
        (volume * level) / 100,
        bus.ctx.currentTime,
        0.07,
      );
  }, [active, profile, identity, level, volume]);
}
