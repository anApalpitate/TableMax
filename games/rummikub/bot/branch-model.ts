import type { JsonValue } from '@tablemax/game-sdk';

function invalid(): never {
  throw Error('拉密分支排序模型无效。');
}

export function decodeRackModel(raw: unknown): number[] {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) invalid();
  const m = raw as Record<string, unknown>;
  if (
    Object.keys(m).sort().join(',') !== 'action,encoder,precision,schema' ||
    m.schema !== 1 ||
    m.encoder !== 'rummikub-full-cover-priority-v1' ||
    m.precision !== 'f16' ||
    typeof m.action !== 'string' ||
    m.action.length !== 32 ||
    !/^[A-Za-z0-9+/]{32}$/.test(m.action)
  )
    invalid();
  const bytes = Uint8Array.from(atob(m.action), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const values: number[] = [];
  for (let offset = 0; offset < bytes.length; offset += 2) {
    const bits = view.getUint16(offset, true),
      exponent = (bits >> 10) & 31,
      fraction = bits & 1023;
    if (exponent === 31) invalid();
    const magnitude =
      exponent === 0
        ? fraction * 2 ** -24
        : (1024 + fraction) * 2 ** (exponent - 25);
    values.push(bits & 0x8000 ? -magnitude : magnitude);
  }
  return values;
}
export function validateRackModel(raw: unknown): JsonValue {
  decodeRackModel(raw);
  return raw as JsonValue;
}
