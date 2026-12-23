import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { assertWorkspaceRoot } from '../../../shared/workspace-root.mjs';

assertWorkspaceRoot();
const task = process.argv[2];
assert.match(task ?? '', /^[a-z0-9][a-z0-9-]{0,69}$/);
const root = resolve('../TMP/TableMaxMaterial');
const original = join(root, 'originals', task, 'power-grid');
const work = join(root, 'work', task, 'power-grid');
const output = join(root, 'exports', task, 'power-grid');
const hash = (data) => createHash('sha256').update(data).digest('hex');
const tool = JSON.parse(
  await readFile('tools/assets/ffmpeg-tool.json', 'utf8'),
);
assert.equal(hash(await readFile(tool.binary)), tool.binarySha256);
const ffmpeg = (args, input) => {
  const result = spawnSync(
    tool.binary,
    ['-loglevel', 'error', '-nostdin', '-n', ...args],
    { input, windowsHide: true },
  );
  assert.equal(result.status, 0, result.stderr.toString());
  return result.stdout;
};
const rate = 32000,
  duration = 0.83;
const raw = Buffer.alloc(rate * duration * 2);
const tau = Math.PI * 2;
// A low switch, two different tuned metal tongues, then a short fifth.
// Fixed local synthesis, no recordings, music or downloaded samples.
const strikes = [
  [0.015, 124, 0.116, 48],
  [0.074, 783.99, 0.134, 8.2],
  [0.202, 1046.5, 0.102, 7.4],
  [0.222, 392, 0.064, 6.5],
];
let sum = 0,
  peak = 0;
let noise = 678211;
for (let i = 0; i < raw.length / 2; i++) {
  const t = i / rate;
  let value = 0;
  for (const [start, hz, level, fall] of strikes) {
    const age = t - start;
    if (age < 0) continue;
    const attack = Math.min(1, age / 0.0025);
    const phase = tau * age * hz;
    const ring =
      Math.sin(phase) +
      0.27 * Math.sin(2.013 * phase) * Math.exp(-8 * age) +
      0.16 * Math.sin(3.94 * phase) * Math.exp(-24 * age);
    const click =
      Math.sin(phase * (1 + 1.8 * Math.exp(-160 * age))) +
      0.6 * Math.sin(phase * 4.71);
    noise = (Math.imul(1664525, noise) + 1013904223) >>> 0;
    value +=
      level *
      attack *
      Math.exp(-fall * age) *
      (hz === 124
        ? click + (noise / 2147483648 - 1) * 0.43 * Math.exp(-50 * age)
        : ring);
  }
  const sample = Math.round(value * Math.min(1, (duration - t) / 0.09) * 32767);
  raw.writeInt16LE(sample, i * 2);
  sum += (sample / 32768) ** 2;
  peak = Math.max(peak, Math.abs(sample) / 32768);
}
const rms = Math.sqrt((2 * sum) / raw.length);
assert(peak < 0.5 && rms >= 0.025 && rms < 0.085);
for (const folder of [original, work, output])
  await mkdir(folder, { recursive: true });
const wav = join(original, 'supply-v3.wav'),
  flac = join(work, 'supply-v3.flac');
ffmpeg(
  [
    '-f',
    's16le',
    '-ar',
    String(rate),
    '-ac',
    '1',
    '-i',
    'pipe:0',
    '-bitexact',
    wav,
  ],
  raw,
);
ffmpeg([
  '-i',
  wav,
  '-c:a',
  'flac',
  '-compression_level',
  '12',
  '-metadata_header_padding',
  '0',
  '-bitexact',
  flac,
]);
assert.deepEqual(ffmpeg(['-i', flac, '-f', 's16le', 'pipe:1']), raw);
const bytes = await readFile(flac);
const report = {
  file: 'supply-v3.flac',
  cue: 'supply',
  source: 'Original synthesized contact and tuned metal chime',
  generator: 'tools/assets/games/power-grid/prepare-supply-audio.mjs',
  rate,
  duration,
  peak,
  rms,
  strikes,
  sha256: hash(bytes),
  pcmSha256: hash(raw),
  bytes: bytes.length,
};
await writeFile(join(output, report.file), bytes, { flag: 'wx' });
await writeFile(
  join(output, 'supply-v3.json'),
  JSON.stringify(report, null, 2) + '\n',
  { flag: 'wx' },
);
console.log(JSON.stringify(report));
