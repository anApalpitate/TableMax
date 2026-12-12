import type { JsonValue } from './index';

/** A compact, data-only actor. Arrays contain little-endian row-major weights. */
export type ActorWeights = {
  schema: 1;
  obs: number;
  act: number;
  hidden: number;
  precision?: 'f16' | 'i8';
  scales?: Record<'state' | 'action' | 'bias' | 'output', number>;
  state: string;
  action: string;
  bias: string;
  output: string;
};

export function policyScores(model: ActorWeights) {
  const stride =
    model.precision === 'i8' ? 1 : model.precision === 'f16' ? 2 : 4;
  function half(bits: number) {
    const exponent = (bits >> 10) & 31;
    const fraction = bits & 1023;
    const sign = bits & 0x8000 ? -1 : 1;
    if (exponent === 31) return NaN;
    return (
      sign *
      (exponent === 0
        ? fraction * 2 ** -24
        : (1024 + fraction) * 2 ** (exponent - 25))
    );
  }
  function unpack(field: 'state' | 'action' | 'bias' | 'output', size: number) {
    const encoded = model[field];
    const scale = model.scales?.[field];
    if (
      stride === 1 &&
      !(typeof scale === 'number' && Number.isFinite(scale) && scale > 0)
    )
      throw Error('Invalid policy scale');
    if (
      typeof encoded !== 'string' ||
      encoded.length > Math.ceil((size * stride) / 3) * 4
    )
      throw Error('Bad policy dimensions');
    const binary = atob(encoded);
    if (binary.length !== size * stride) throw Error('Bad policy dimensions');
    const bytes = Uint8Array.from(binary, (byte) => byte.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    const data = Float32Array.from({ length: size }, (_, i) =>
      stride === 1
        ? view.getInt8(i) * scale!
        : stride === 4
          ? view.getFloat32(i * 4, true)
          : half(view.getUint16(i * 2, true)),
    );
    if (!data.every(Number.isFinite)) throw Error('Nonfinite policy');
    return data;
  }
  if (
    model.schema !== 1 ||
    (model.precision !== undefined &&
      model.precision !== 'f16' &&
      model.precision !== 'i8') ||
    ![model.obs, model.act, model.hidden].every(
      (count) => Number.isInteger(count) && count > 0 && count <= 256,
    )
  )
    throw Error('Unknown policy schema');
  const w = unpack('state', model.obs * model.hidden);
  const a = unpack('action', model.act * model.hidden);
  const b = unpack('bias', model.hidden);
  const out = unpack('output', model.hidden);
  return (obs: readonly number[], actions: readonly (readonly number[])[]) => {
    if (obs.length !== model.obs) throw Error('Observation schema changed');
    const base = Array.from(b, (bias, h) => {
      for (let j = 0; j < obs.length; j++)
        bias += obs[j]! * w[h * model.obs + j]!;
      return bias;
    });
    return actions.map((features) => {
      if (features.length !== model.act) throw Error('Action schema changed');
      let score = 0;
      for (let h = 0; h < base.length; h++) {
        let value = base[h]!;
        for (let j = 0; j < features.length; j++)
          value += features[j]! * a[h * model.act + j]!;
        score += Math.tanh(value) * out[h]!;
      }
      return score;
    });
  };
}

/** Keep the incumbent and comparable legal offers around its price. */
export function boundedAmountChoices(
  actions: readonly JsonValue[],
  reference: JsonValue,
  cash: number,
  floor: number,
  ceiling: number,
) {
  const anchor = (reference as { amount?: number }).amount ?? floor;
  const width = Math.max(2, Math.floor(cash / 20));
  const keep = new Set([
    floor,
    ceiling,
    ...[-2, -1, 0, 1, 2].map((step) => anchor + step * width),
  ]);
  return actions.filter((action) => {
    const { amount } = action as { amount?: number };
    return amount === undefined || keep.has(amount);
  });
}
