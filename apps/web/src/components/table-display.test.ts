import { describe, expect, it, vi } from 'vitest';
import { tableDisplay, tableFullscreen } from './table-display';

function device() {
  const request = vi.fn(async () => {
    doc.fullscreenElement = doc.documentElement;
  });
  const doc = {
    fullscreenEnabled: true,
    fullscreenElement: null as object | null,
    documentElement: { requestFullscreen: request },
    exitFullscreen: vi.fn(async () => {
      doc.fullscreenElement = null;
    }),
  };
  const orientation = { lock: vi.fn(async () => {}), unlock: vi.fn() };
  const display = tableFullscreen(doc, orientation);
  return { doc, request, orientation, display };
}

describe('player table orientation', () => {
  it('uses landscape for admission, lobby and play', () => {
    expect(tableDisplay('phone', false, true)).toBeNull();
    expect(tableDisplay('phone', false, false)).toBe('landscape');
    expect(tableDisplay('tablet', false, false)).toBe('landscape');
    expect(tableDisplay('phone', true, false)).toBe('landscape');
    expect(tableDisplay('phone', true, true)).toBeNull();
    expect(tableDisplay('tablet', false, true)).toBeNull();
    expect(tableDisplay('tablet', true, false)).toBe('landscape');
    expect(tableDisplay('desktop', true, false)).toBeNull();
  });
  it('requests the top document synchronously and only locks a live table', async () => {
    const { display, request, orientation, doc } = device();
    const pending = display.request();
    expect(request).toHaveBeenCalledWith({ navigationUI: 'hide' });
    await pending;
    expect(orientation.lock).not.toHaveBeenCalled();
    display.setTable(true);
    await Promise.resolve();
    expect(orientation.lock).toHaveBeenCalledWith('landscape');
    display.setTable(false);
    expect(orientation.unlock).toHaveBeenCalledTimes(1);
    expect(doc.exitFullscreen).toHaveBeenCalledTimes(1);
  });
  it('does not exit a pre-existing fullscreen or retry a user exit', async () => {
    const { display, request, orientation, doc } = device();
    doc.fullscreenElement = doc.documentElement;
    display.setTable(true);
    await Promise.resolve();
    display.setTable(false);
    expect(doc.exitFullscreen).not.toHaveBeenCalled();
    display.setTable(true);
    doc.fullscreenElement = null;
    display.changed();
    display.setTable(false);
    expect(request).not.toHaveBeenCalled();
    expect(orientation.unlock).toHaveBeenCalledTimes(2);
  });
  it('only asks once when a fullscreen event arrives before the grant and orientation lock is denied', async () => {
    const { display, request, orientation, doc } = device();
    request.mockImplementationOnce(async () => {
      doc.fullscreenElement = doc.documentElement;
      display.changed();
    });
    orientation.lock.mockRejectedValueOnce(new Error('unsupported'));
    display.setTable(true);
    expect(await display.request()).toBe(true);
    display.changed();
    expect(orientation.lock).toHaveBeenCalledTimes(1);
    doc.fullscreenElement = null;
    display.changed();
    expect(await display.request()).toBe(true);
    expect(orientation.lock).toHaveBeenCalledTimes(2);
    display.dispose();
  });
  it('keeps manual rotation possible when fullscreen or landscape lock fails', async () => {
    const { display, request, orientation, doc } = device();
    request.mockRejectedValueOnce(new Error('denied'));
    display.setTable(true);
    expect(await display.request()).toBe(false);
    expect(orientation.lock).not.toHaveBeenCalled();
    orientation.lock.mockRejectedValueOnce(new Error('unsupported'));
    expect(await display.request()).toBe(true);
    display.setTable(false);
    expect(doc.exitFullscreen).toHaveBeenCalledTimes(1);
    doc.fullscreenEnabled = false;
    expect(await display.request()).toBe(false);
  });
  it('releases a late grant after the player session has been closed', async () => {
    const { display, request, orientation, doc } = device();
    let grant!: () => void;
    request.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          grant = () => {
            doc.fullscreenElement = doc.documentElement;
            resolve();
          };
        }),
    );
    display.setTable(true);
    const first = display.request();
    const duplicate = display.request();
    display.setTable(false);
    grant();
    await Promise.all([first, duplicate]);
    expect(request).toHaveBeenCalledTimes(1);
    expect(doc.exitFullscreen).toHaveBeenCalledTimes(1);
    expect(orientation.lock).not.toHaveBeenCalled();
  });
});
