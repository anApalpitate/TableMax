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

// Reuse the existing device preference and master mix. Only the active cue
// is fetched. A remount never resumes a previous room's music.
const cues = import.meta.glob<string>(
  '../../../../assets/platform/music/*.mp3',
  { query: '?url', import: 'default', eager: true },
);
function makeRoom(ctx: AudioContext, profile: RoomTone) {
  const mix = ctx.createGain();
  mix.gain.value = 0;
  mix.connect(ctx.destination);
  const abort = new AbortController();
  let loop: AudioBufferSourceNode | undefined;
  const asset = cues['../../../../assets/platform/music/' + profile + '.mp3'];
  if (!asset) throw new Error('Unknown soundtrack');
  void fetch(asset, { signal: abort.signal })
    .then(async (response) => {
      if (!response.ok) throw new Error('Music unavailable');
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (abort.signal.aborted || ctx.state === 'closed') return;
      loop = ctx.createBufferSource();
      loop.buffer = buffer;
      loop.loop = true;
      loop.connect(mix);
      loop.start();
    })
    .catch(() => {
      if (!abort.signal.aborted) void ctx.close().catch(() => {});
    });
  return {
    gain: mix.gain,
    stop: () => {
      abort.abort();
      loop?.stop();
      loop?.disconnect();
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
        (volume * level) / 160,
        bus.ctx.currentTime,
        0.07,
      );
  }, [active, profile, identity, level, volume]);
}
