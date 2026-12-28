import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { AVATAR_PRESETS } from '@tablemax/protocol';
import {
  avatarParts,
  miniatureParts,
  figureURL,
  renderFigure,
} from './figures';
import { avatarFor } from './avatars';
import { portraitPng } from './portrait-png';

// Decode independently with the project's locked avatar image reader.
const { PNG } = createRequire(
  new URL('../../../server/package.json', import.meta.url),
)('pngjs') as {
  PNG: {
    sync: {
      read(
        data: Buffer,
        options: { checkCRC: boolean },
      ): { width: number; height: number; data: Buffer };
    };
  };
};
function decode(url: string) {
  expect(url.startsWith('data:image/png;base64,')).toBe(true);
  return PNG.sync.read(Buffer.from(url.split(',')[1]!, 'base64'), {
    checkCRC: true,
  });
}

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
    for (const preset of AVATAR_PRESETS) {
      expect(avatarParts(preset.id)).toEqual(
        miniatureParts(Number(preset.id.slice(7))).slice(2),
      );
    }
    expect(avatarParts(custom)).toEqual([]);
    expect(avatarFor(custom)).toBe('/api/avatars/' + custom);
    expect(figureURL(custom)).toBe('');
    expect(avatarFor('avatar-999')).toBe('');
    expect(avatarFor('avatar-01')).toBe('');
  });
  it('keeps original seat identity and exact model pixels when canvas export fails', () => {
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
    expect(
      decode(fallback).data.equals(Buffer.from(renderFigure(1, -0.115, 192))),
    ).toBe(true);
    expect(avatarFor('avatar-1') === fallback).toBe(true);
    expect(toDataURL).toHaveBeenCalledOnce();
  });
  it('preserves alpha, colour and rotation for every preset without a canvas context', () => {
    vi.stubGlobal('document', {
      createElement: () => ({ getContext: () => null }),
    });
    const variants = new Set<string>();
    for (const preset of AVATAR_PRESETS) {
      const n = Number(preset.id.slice(7));
      for (const turn of [0, -3, 3]) {
        const url = avatarFor(preset.id, turn);
        const { width, height, data } = decode(url);
        expect([width, height]).toEqual([192, 192]);
        expect(
          data.equals(Buffer.from(renderFigure(n, -0.115 + turn * 0.13, 192))),
        ).toBe(true);
        variants.add(createHash('sha256').update(data).digest('hex'));
      }
    }
    expect(variants.size).toBe(26 * 3);
  });
  it('stores complete scanlines across deflate block boundaries and rejects bad dimensions', () => {
    for (const size of [1, 127, 128, 181, 192]) {
      const pixels = Uint8ClampedArray.from(
        { length: size * size * 4 },
        (_, i) => (i * 31) % 256,
      );
      expect(
        decode(portraitPng(pixels, size)).data.equals(Buffer.from(pixels)),
      ).toBe(true);
    }
    for (const size of [0, 1.5, 2, 193])
      expect(() => portraitPng(new Uint8ClampedArray(4), size)).toThrow(
        RangeError,
      );
  });
});

it('changes only face details on a blink and keeps every base planted', () => {
  for (const preset of AVATAR_PRESETS) {
    const n = Number(preset.id.slice(7)),
      a = renderFigure(n, -0.115, 96),
      b = renderFigure(n, -0.115, 96, true);
    expect(a.slice(96 * 4 * 69)).toEqual(b.slice(96 * 4 * 69));
    let delta = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i]) delta++;
    expect(delta).toBeGreaterThan(6);
    expect(delta).toBeLessThan(600);
  }
});
