import { createHash } from 'node:crypto';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { AVATAR_PRESETS } from '@tablemax/protocol';
import { figureURL, renderFigure } from './figures';
import { avatarFor } from './avatars';

afterEach(() => vi.unstubAllGlobals());
describe('table pieces for preset portraits', () => {
  it('provides a distinct painted face and rotation for each authorized preset', () => {
    const faces = new Set<string>();
    const render = (seat: number, angle: number) => {
      const pixels = renderFigure(seat, angle, 72);
      let filled = 0;
      for (let p = 3; p < pixels.length; p += 4) if (pixels[p]) filled++;
      expect(filled).toBeGreaterThan(72 * 72 * 0.19);
      expect(filled).toBeLessThan(72 * 72 * 0.77);
      return createHash('sha256').update(pixels).digest('hex');
    };
    for (const preset of AVATAR_PRESETS) {
      const n = Number(preset.id.slice('avatar-'.length));
      faces.add(render(n, -0.115));
      expect(render(n, -0.49)).not.toEqual(render(n, 0.27));
    }
    expect(faces.size).toBe(26);
    expect(faces.size).toBe(AVATAR_PRESETS.length);
  });
  it('leaves custom portraits on the server path and declines unknown ids', () => {
    const custom = 'custom-' + 'a'.repeat(64);
    expect(avatarFor(custom)).toBe('/api/avatars/' + custom);
    expect(figureURL(custom)).toBe('');
    expect(avatarFor('avatar-999')).toBe('');
    expect(avatarFor('avatar-01')).toBe('');
  });
  it('falls back to the original icon if a browser cannot export the drawing', () => {
    const toDataURL = vi.fn(() => {
      throw new Error('unavailable');
    });
    vi.stubGlobal('document', {
      createElement: () => ({
        getContext: () => ({
          createImageData: () => ({
            data: new Uint8ClampedArray(192 * 192 * 4),
          }),
          putImageData: () => {},
        }),
        toDataURL,
      }),
    });
    const fallback = avatarFor('avatar-1');
    expect(toDataURL).toHaveBeenCalledOnce();
    expect(fallback).toMatch(/avatar-1[^/]*\.webp|^data:image\/webp/);
  });
});
