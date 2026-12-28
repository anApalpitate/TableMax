// A synchronous, local fallback for the renderer's fixed RGBA frames.
// PNG with unfiltered rows and stored DEFLATE blocks keeps this path
// independent of Canvas export and third-party browser compression code.
// No file or uploaded image is read by this encoder.
let crcTable: Uint32Array | undefined;

export function portraitPng(pixels: Uint8ClampedArray, size: number) {
  if (
    !Number.isInteger(size) ||
    size < 1 ||
    size > 192 ||
    pixels.length !== size * size * 4
  )
    throw new RangeError('Invalid portrait frame');
  const stride = 1 + size * 4;
  const rows = new Uint8Array(stride * size);
  for (let y = 0; y < size; y++)
    rows.set(pixels.subarray(y * size * 4, (y + 1) * size * 4), y * stride + 1);

  // zlib header, one or more stored blocks, then Adler-32.
  const max = 65535;
  const payload = 2 + rows.length + Math.ceil(rows.length / max) * 5 + 4;
  const out = new Uint8Array(8 + 12 + 13 + 12 + payload + 12);
  const view = new DataView(out.buffer);
  let cursor = 0;
  function word(n: number) {
    view.setUint32(cursor, n);
    cursor += 4;
  }
  function chunk(label: string, bytes: number, write?: () => void) {
    word(bytes);
    const start = cursor;
    for (const char of label) out[cursor++] = char.charCodeAt(0);
    write?.();
    const table = (crcTable ??= Uint32Array.from({ length: 256 }, (_, num) => {
      let value = num;
      for (let i = 0; i < 8; i++)
        value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
      return value;
    }));
    let crc = 0xffffffff;
    for (let i = start; i < cursor; i++)
      crc = table[(crc ^ out[i]!) & 255]! ^ (crc >>> 8);
    word(~crc);
  }
  word(0x89504e47);
  word(0x0d0a1a0a);
  chunk('IHDR', 13, () => {
    word(size);
    word(size);
    out[cursor++] = 8;
    out[cursor++] = 6;
    cursor += 3;
  });
  chunk('IDAT', payload, () => {
    out[cursor++] = 0x78;
    out[cursor++] = 1;
    let a = 1,
      b = 0;
    for (let i = 0; i < rows.length; i += max) {
      const block = rows.subarray(i, i + max);
      out[cursor++] = Number(i + block.length === rows.length);
      view.setUint16(cursor, block.length, true);
      view.setUint16(cursor + 2, ~block.length, true);
      cursor += 4;
      out.set(block, cursor);
      cursor += block.length;
      for (const byte of block) {
        a = (a + byte) % 65521;
        b = (b + a) % 65521;
      }
    }
    word((b << 16) | a);
  });
  chunk('IEND', 0);
  let binary = '';
  for (let i = 0; i < out.length; i += 8192)
    binary += String.fromCharCode(...out.subarray(i, i + 8192));
  return 'data:image/png;base64,' + btoa(binary);
}
