import { expect, it, vi } from 'vitest';
import { desktop, type DisplaySnapshot } from './client';

function host(channels: Partial<Window>): Window {
  const target = { ...channels };
  return Object.assign(target, { top: target }) as Window;
}

it('leaves browsers, embedded frames and incompatible hosts without private capabilities', () => {
  const update = { read: vi.fn() } as unknown as Window['tablemaxUpdate'];
  const top = host({ tablemaxUpdate: update! });
  expect(desktop().update).toBeUndefined();
  expect(desktop(top).update).toBe(update);
  expect(desktop({ ...top, top } as Window).update).toBeUndefined();
  expect(
    desktop(host({ tablemaxDesktopVersion: 2, tablemaxUpdate: update! }))
      .update,
  ).toBeUndefined();
});

it('uses explicit invitation support and degrades a versioned shell to copy', () => {
  expect(desktop(host({})).joinAction).toBeUndefined();
  expect(desktop(host({ tablemaxDesktopVersion: 1 })).joinAction).toBe(
    'copy-current',
  );
  const native = host({ tablemaxJoinAction: 'open-current' });
  expect(desktop(native).joinAction).toBe('open-current');
  expect(
    desktop({ ...native, top: native } as Window).joinAction,
  ).toBeUndefined();
  expect(
    desktop(
      host({ tablemaxDesktopVersion: 2, tablemaxJoinAction: 'open-current' }),
    ).joinAction,
  ).toBeUndefined();
});

it.each([undefined, 1])(
  'round trips only provided channels (protocol %s)',
  async (version) => {
    let saved: DisplaySnapshot = {
      preferences: { resolution: 'auto', interfaceScale: 100 },
      viewport: { width: 800, height: 600 },
      screen: { width: 1600, height: 1200, scaleFactor: 2 },
      zoomFactor: 1,
      limited: false,
    };
    const connect = () =>
      host({
        ...(version === undefined ? {} : { tablemaxDesktopVersion: version }),
        tablemaxDisplay: {
          read: async () => saved,
          update: async (preferences) => {
            if (preferences.interfaceScale === 150) throw Error('read-only');
            saved = { ...saved, preferences };
            listeners.forEach((fn) => fn(saved));
            return saved;
          },
          subscribe(fn) {
            listeners.add(fn);
            return () => {
              listeners.delete(fn);
            };
          },
        },
      });
    const listeners = new Set<(state: DisplaySnapshot) => void>();
    const target = connect();
    const bridge = desktop(target).display!;
    expect(desktop(target).display).toBe(bridge);
    expect(desktop(target).update).toBeUndefined();
    const notify = vi.fn();
    const remove = bridge.subscribe(notify);
    const value = await bridge.update({
      resolution: 'auto',
      interfaceScale: 125,
    });
    expect(notify).toHaveBeenCalledWith(value);
    await expect(
      bridge.update({ resolution: 'auto', interfaceScale: 150 }),
    ).rejects.toThrow('read-only');
    expect(await desktop(connect()).display!.read()).toEqual(value);
    remove();
    await bridge.update({ resolution: 'auto', interfaceScale: 100 });
    expect(notify).toHaveBeenCalledTimes(1);
  },
);
