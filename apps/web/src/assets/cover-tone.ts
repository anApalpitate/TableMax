import { useState, type CSSProperties, type SyntheticEvent } from 'react';

// A small sample of the already decoded public cover. Each colour votes
// proportionally to its chroma. Blank paper, text and transparency carry
// almost no weight. Only the resulting hue is kept, never pixel data.
export function coverTone(rgba: Uint8ClampedArray) {
  const weights = Array<number>(24).fill(0);
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const red = rgba[i]!,
      green = rgba[i + 1]!,
      blue = rgba[i + 2]!;
    const hi = Math.max(red, green, blue),
      lo = Math.min(red, green, blue);
    const chroma = hi - lo;
    if (chroma < 24 || hi < 50 || lo > 215 || rgba[i + 3]! < 128) continue;
    const sector =
      hi === red
        ? (green - blue) / chroma
        : hi === green
          ? 2 + (blue - red) / chroma
          : 4 + (red - green) / chroma;
    const bin = Math.round((sector + 6) * 4) % 24;
    const weight = (chroma * rgba[i + 3]!) / 255;
    for (const offset of [-1, 0, 1]) {
      const j = (bin + offset + 24) % 24;
      weights[j] = weights[j]! + weight * (offset ? 0.35 : 1);
    }
  }
  const best = Math.max(...weights);
  if (best <= 0) return;
  return 'hsl(' + weights.indexOf(best) * 15 + ' 53% 49%)';
}

function readTone(image: HTMLImageElement) {
  if (!image.naturalWidth || !image.naturalHeight) return;
  try {
    const canvas = image.ownerDocument.createElement('canvas');
    canvas.width = canvas.height = 16;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    context.drawImage(image, 0, 0, 16, 16);
    return coverTone(context.getImageData(0, 0, 16, 16).data);
  } catch {
    // A browser may disallow reading image pixels. The unmodified cover
    // and the default felt remain available.
    return;
  }
}

export function useCoverTone(src: string | undefined) {
  const [sample, setSample] = useState<{
    src: string;
    tone?: string | undefined;
    failed: boolean;
  }>();
  const current = sample?.src === src ? sample : undefined;
  return {
    style: current?.tone
      ? ({ '--box-pigment': current.tone } as CSSProperties)
      : undefined,
    failed: current?.failed,
    onLoad: ({ currentTarget }: SyntheticEvent<HTMLImageElement>) => {
      if (src && currentTarget.isConnected)
        setSample({ src, tone: readTone(currentTarget), failed: false });
    },
    onError: () => {
      if (src) setSample({ src, failed: true });
    },
  };
}
