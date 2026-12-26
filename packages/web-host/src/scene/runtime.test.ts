import { afterEach, describe, it, expect, vi } from 'vitest';
import { scenePackPath } from './runtime';

const origin = 'https://table.local';
const pack = '/assets/games/manila/table.pck';

describe('a local display surface', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.resetModules();
  });

  it('accepts development, old module and immutable release URLs', () => {
    for (const path of [
      pack,
      '/@fs/E:/TableMax/assets/games/manila/table.pck',
      '/games/manila/resources/manila/table.pck',
      '/game-packages/' + 'c'.repeat(64) + '/resources/manila/table.pck',
      '/assets/table-K5nxDdSg.pck',
    ]) {
      expect(scenePackPath(origin + path, origin, 'manila')).toBe(path);
    }
    for (const path of [
      'https://other.local' + pack,
      '//other.local' + pack,
      'https://test@table.local' + pack,
      pack + '?v=2',
      pack + '#version',
      pack.replace('manila', 'ra'),
      '/assets/games/ra/../manila/table.pck',
      '/assets/games/ra/%2E%2E/manila/table.pck',
      '/games/ra/resources/manila/table.pck',
      '/game-packages/latest/resources/manila/table.pck',
      '/game-packages/' + 'a'.repeat(64) + '/resources/ra/table.pck',
      '/assets/other.js',
      'blob:' + origin + pack,
    ])
      expect(() => scenePackPath(path, origin, 'manila')).toThrow();
  });

  it('does not start, load scripts or replace the controls without WebGL', async () => {
    const { mountScene } = await import('./runtime');
    const failed = vi.fn();
    vi.stubGlobal('window', { WebAssembly });
    const release = mountScene({} as HTMLCanvasElement, pack, 'manila', {
      ready: vi.fn(),
      painted: vi.fn(),
      failed,
    });
    await vi.waitFor(() => expect(failed).toHaveBeenCalledTimes(1));
    release();
  });

  it('serializes startup, ignores departed callbacks, reuses the script, and detaches after loss', async () => {
    const { mountScene } = await import('./runtime');
    type Bridge = {
      ready(id: string, fn: (value: string) => void): void;
      painted(id: string): void;
    };
    type Config = { canvas: HTMLCanvasElement; onExit(): void };
    const instances: Config[] = [];
    let resolveFirst!: () => void;
    const loading = new Promise<void>((resolve) => {
      resolveFirst = resolve;
    });
    const quit = vi.fn();
    class Engine {
      constructor(public config: Config) {
        instances.push(config);
      }
      startGame() {
        return instances.length === 1 ? loading : Promise.resolve();
      }
      requestQuit() {
        quit();
        this.config.onExit();
      }
    }
    const host = {
      location: { origin },
      Engine,
      WebAssembly,
      WebGL2RenderingContext: {},
      TableMaxSurface: undefined as Bridge | undefined,
    };
    const insert = vi.fn((script: { onload(): void }) => script.onload());
    vi.stubGlobal('window', host);
    vi.stubGlobal('document', {
      head: { append: insert },
      createElement: () => ({ remove: vi.fn() }),
    });
    const first = new EventTarget() as HTMLCanvasElement;
    const old = { ready: vi.fn(), painted: vi.fn(), failed: vi.fn() };
    const leave = mountScene(first, pack, 'manila', old);
    await vi.waitFor(() => expect(instances).toHaveLength(1));
    const previous = host.TableMaxSurface!;
    leave();
    const second = new EventTarget() as HTMLCanvasElement;
    const current = { ready: vi.fn(), painted: vi.fn(), failed: vi.fn() };
    const dispose = mountScene(second, pack, 'manila', current);
    await Promise.resolve();
    expect(instances).toHaveLength(1);
    resolveFirst();
    await vi.waitFor(() => expect(instances).toHaveLength(2));
    expect(insert).toHaveBeenCalledTimes(1);
    expect(first.id).not.toEqual(second.id);
    previous.ready(first.id, vi.fn());
    previous.painted(first.id);
    expect(old.ready).not.toHaveBeenCalled();
    expect(old.painted).not.toHaveBeenCalled();
    expect(old.failed).not.toHaveBeenCalled();
    const bridge = host.TableMaxSurface!;
    const paint = vi.fn();
    bridge.ready(first.id, paint);
    bridge.painted(first.id);
    expect(current.ready).not.toHaveBeenCalled();
    expect(current.painted).not.toHaveBeenCalled();
    bridge.ready(second.id, paint);
    bridge.painted(second.id);
    expect(current.painted).toHaveBeenCalledTimes(1);
    const write = current.ready.mock.calls[0]![0] as (data: string) => void;
    write('one');
    second.dispatchEvent(new Event('webglcontextlost'));
    second.dispatchEvent(new Event('webglcontextlost'));
    write('stale');
    await vi.waitFor(() => expect(quit).toHaveBeenCalledTimes(2));
    expect(paint.mock.calls).toEqual([['one']]);
    expect(current.failed).toHaveBeenCalledTimes(1);
    expect(host.TableMaxSurface).toBeUndefined();
    dispose();
  });
});
