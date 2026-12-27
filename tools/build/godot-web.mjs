import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { promisify } from 'node:util';
import {
  brotliCompress,
  brotliDecompress,
  constants,
  inflateRaw,
} from 'node:zlib';
import {
  isDirectExecution,
  assertWorkspaceRoot,
  workspaceRoot,
} from '../shared/workspace-root.mjs';

const run = promisify(execFile);
const version = '4.8-stable';
const directory = resolve(workspaceRoot, '.cache/godot-web', version);
const name = 'web_nothreads_release.zip';
const digest =
  'db4f4b1b66353f7e33e0f190dc2e608e50970a1995e8ad9628e8d2852e57105a';
export const engineDirectory = 'godot-4.8-' + digest.slice(0, 8);
const members = {
  'godot.js':
    'c430d0e8fbfdbb756b1809ef7b5bb5a3131325ed100bd23c8ff9f353129bbd16',
  'godot.wasm':
    'ff9a6dd128625680e56144c68144397c3ae8118f7b4af23ade85e5adee4446e0',
  'godot.audio.worklet.js':
    '5b476a9c9ce642c0ee4256436d1bc31d9c38f868aca0f9a8e2a57c18d2dec2a3',
  'godot.audio.position.worklet.js':
    '9563a71ccf01e408b2ca37f5a0c9945a49f03c24971c3c7b88bc0c8f047a74a9',
};
const notices = {
  'LICENSE.txt':
    'b0435e3b3e4e55238f05f4b306f30524a1b2e20147810d436eaa554fa6855c80',
  'COPYRIGHT.txt':
    '6acd88cfabbcdca0e435cb90b2f90145e06bdd84231b63a420a9ee3585f1a07a',
};
const checked = (bytes, expected, file) => {
  if (createHash('sha256').update(bytes).digest('hex') !== expected)
    throw Error('Godot 4.8 verified input mismatch: ' + file);
  return bytes;
};
async function cached(file, expected, make) {
  const path = join(directory, file);
  try {
    return checked(await readFile(path), expected, file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const result = checked(await make(), expected, file);
  try {
    await writeFile(path, result, { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    return checked(await readFile(path), expected, file);
  }
  return result;
}

async function download(url, options = []) {
  return (
    await run(
      process.platform === 'win32' ? 'curl.exe' : 'curl',
      [
        '--fail',
        '--silent',
        '--show-error',
        '--location',
        '--max-time',
        '120',
        '--retry',
        '1',
        ...options,
        url,
      ],
      { encoding: 'buffer', windowsHide: true, maxBuffer: 11_000_000 },
    )
  ).stdout;
}

// Exact DEFLATE member of the upstream 4.8 standard TPZ, inspected after
// verifying the full official archive. Fetch just 9.7 MB, not all platforms.
export async function prepareGodotWeb() {
  await mkdir(directory, { recursive: true });
  await cached(name, digest, async () => {
    const bytes = await download(
      'https://godot-releases.nbg1.your-objectstorage.com/' +
        version +
        '/Godot_v' +
        version +
        '_export_templates.tpz',
      ['--range', '1123487587-1133176437'],
    );
    return promisify(inflateRaw)(bytes, { maxOutputLength: 9_705_503 });
  });
  const assets = new Map();
  assets.set(
    'scene-worker.js',
    await readFile(resolve(workspaceRoot, 'tools/build/scene-worker.js')),
  );
  for (const [file, expected] of Object.entries(members)) {
    const bytes = await cached(file, expected, async () => {
      const [program, args] =
        process.platform === 'linux'
          ? ['unzip', ['-p', join(directory, name), file]]
          : ['tar', ['-xOf', join(directory, name), file]];
      return (
        await run(program, args, {
          encoding: 'buffer',
          windowsHide: true,
          maxBuffer: 33_000_000,
        })
      ).stdout;
    });
    assets.set(file, bytes);
  }
  for (const [file, expected] of Object.entries(notices)) {
    const bytes = await cached(file, expected, () =>
      download(
        'https://raw.githubusercontent.com/godotengine/godot/' +
          version +
          '/' +
          file,
      ),
    );
    assets.set(file, bytes);
  }
  return assets;
}

// Pre-compress the verified engine once on a cold tool cache. Pin the
// representation separately from the original Godot release digest.
async function packedEngine(bytes) {
  const packed = await cached(
    'godot.wasm-q11-w24.br',
    '67b5480dd0b07da10db28c2b425bb21bfa920383284b363d9c6d9cff2d2ce7f3',
    () =>
      promisify(brotliCompress)(bytes, {
        params: {
          [constants.BROTLI_PARAM_QUALITY]: 11,
          [constants.BROTLI_PARAM_LGWIN]: 24,
          [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length,
        },
      }),
  );
  if (
    packed.length >= bytes.length ||
    !(
      await promisify(brotliDecompress)(packed, {
        maxOutputLength: bytes.length,
      })
    ).equals(bytes)
  )
    throw Error('Godot web compression did not round-trip');
  return packed;
}

// Every game references the same content-pinned template. Only gameplay
// creates a script tag or fetches Wasm; the box never starts the engine.
export function godotWebPlugin(prefix = 'runtime/v1/') {
  const path = prefix + engineDirectory + '/';
  return {
    name: 'tablemax-godot-web',
    async generateBundle() {
      const assets = await prepareGodotWeb();
      for (const [file, bytes] of assets) {
        const wasm = file === 'godot.wasm';
        this.emitFile({
          type: 'asset',
          fileName: path + file + (wasm ? '.br' : ''),
          source: wasm ? await packedEngine(bytes) : bytes,
        });
      }
    },
    configureServer(server) {
      let ready;
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        if (!url.startsWith('/' + path)) return next();
        try {
          const assets = await (ready ??= prepareGodotWeb());
          const file = url.slice(path.length + 1);
          if (!assets.has(file)) {
            res.statusCode = 404;
            return res.end();
          }
          res.setHeader(
            'Content-Type',
            file.endsWith('.wasm')
              ? 'application/wasm'
              : file.endsWith('.js')
                ? 'text/javascript'
                : 'text/plain',
          );
          res.end(assets.get(file));
        } catch (error) {
          ready = undefined;
          next(error);
        }
      });
    },
  };
}

if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  const files = await prepareGodotWeb();
  console.log(engineDirectory, Array.from(files.keys()).join(', '));
}
