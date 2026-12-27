import type { FastifyInstance, FastifyReply } from 'fastify';
import { createReadStream, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { pipeline } from 'node:stream';
import {
  brotliDecompress,
  createGzip,
  createGunzip,
  createBrotliCompress,
  constants,
  gzip,
} from 'node:zlib';

const decompress = promisify(brotliDecompress);
const gzipBytes = promisify(gzip);
const contentTypes = {
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
} as const;

// Only the public scripts and styles use this path. Session data, credentials,
// private projections, audio and byte-range requests never enter an encoder.
function encodingFor(value: string | string[] | undefined, brotli = true) {
  const header = Array.isArray(value) ? value.join(',') : value;
  if (!header) return 'identity';
  const q = new Map<string, number>();
  for (const item of header.split(',')) {
    const match =
      /^(br|gzip|identity|\*)(?:\s*;\s*q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/i.exec(
        item.trim(),
      );
    if (match) q.set(match[1]!.toLowerCase(), Number(match[2] ?? 1));
  }
  const all = q.get('*');
  const br = brotli ? (q.get('br') ?? all ?? 0) : 0,
    gz = q.get('gzip') ?? all ?? 0;
  const identity = q.get('identity') ?? (all === 0 ? 0 : undefined);
  if (identity !== undefined && identity > Math.max(br, gz)) return 'identity';
  if (br > 0 && br >= gz) return 'br';
  if (gz > 0) return 'gzip';
  return identity === 0 ? null : 'identity';
}

/** Stream approved public game code; do not cache a release across requests. */
export function sendGameCode(reply: FastifyReply, path: string) {
  reply.header('Vary', 'Accept-Encoding');
  const encoding = encodingFor(reply.request.headers['accept-encoding']);
  if (!encoding)
    return reply.code(406).header('Cache-Control', 'no-store').send();
  const file = createReadStream(path);
  if (encoding === 'identity') return reply.send(file);
  const encoder =
    encoding === 'gzip'
      ? createGzip({ level: 4 })
      : createBrotliCompress({
          params: { [constants.BROTLI_PARAM_QUALITY]: 4 },
        });
  // Propagate source and client aborts in both directions.
  pipeline(file, encoder, (error) => {
    if (error && !encoder.destroyed) encoder.destroy(error);
  });
  return reply.header('Content-Encoding', encoding).send(encoder);
}

/** Preserve the original URLs, bounded decompression and identity fallback. */
export function registerPackedWeb(app: FastifyInstance, root: string): void {
  const runtimes = join(root, 'runtime/v1');
  if (existsSync(runtimes)) {
    for (const dir of readdirSync(runtimes, { withFileTypes: true })) {
      if (!dir.isDirectory() || !/^godot-\d+\.\d+-[0-9a-f]{8}$/.test(dir.name))
        continue;
      const brPath = join(runtimes, dir.name, 'godot.wasm.br');
      const legacyPath = join(runtimes, dir.name, 'godot.wasm.gz');
      const packed = existsSync(brPath);
      if (!packed && !existsSync(legacyPath)) continue;
      // A phone on a non-secure LAN may only advertise gzip. Share that
      // conversion across simultaneous seats. Keep neither the raw engine
      // nor the secondary representation on disk.
      let compressed: { digest: string; result: Promise<Buffer> } | undefined;
      app.get(
        '/runtime/v1/' + dir.name + '/godot.wasm',
        async (request, reply) => {
          reply.header('Vary', 'Accept-Encoding');
          const encoding = encodingFor(
            request.headers['accept-encoding'],
            packed,
          );
          if (!encoding) return reply.code(406).send();
          reply
            .type('application/wasm')
            .header('Cache-Control', 'public, max-age=31536000, immutable');
          if (packed) {
            if (encoding === 'br')
              return reply
                .header('Content-Encoding', 'br')
                .send(createReadStream(brPath));
            const bytes = await readFile(brPath);
            const decode = () =>
              decompress(bytes, { maxOutputLength: 33_000_000 });
            if (encoding === 'identity') return reply.send(await decode());
            const digest = createHash('sha256').update(bytes).digest('hex');
            if (compressed?.digest !== digest) {
              const result = decode().then((raw) =>
                gzipBytes(raw, { level: 6, maxOutputLength: 12 * 1024 * 1024 }),
              );
              compressed = { digest, result };
            }
            const current = compressed;
            try {
              const data = await current.result;
              return reply.header('Content-Encoding', 'gzip').send(data);
            } catch (error) {
              if (compressed === current) compressed = undefined;
              throw error;
            }
          }
          // Existing development fixtures and earlier payloads have gzip only.
          const file = createReadStream(legacyPath);
          if (encoding === 'gzip')
            return reply.header('Content-Encoding', 'gzip').send(file);
          const decoder = createGunzip();
          pipeline(file, decoder, (error) => {
            if (error && !decoder.destroyed) decoder.destroy(error);
          });
          return reply.send(decoder);
        },
      );
    }
  }
  for (const directory of ['assets', 'runtime/v1', 'runtime/v1/assets']) {
    const location = join(root, directory);
    if (!existsSync(location)) continue;
    for (const file of readdirSync(location, { withFileTypes: true })) {
      const match = /^([\w-]+\.(js|css))\.br$/.exec(file.name);
      if (!file.isFile() || !match || existsSync(join(location, match[1]!)))
        continue;
      const [name, extension] = match.slice(1) as [
        string,
        keyof typeof contentTypes,
      ];
      // Per service and route. Always re-read the actual compressed asset,
      // including on a conditional request. Do not trust mtime or length.
      let checked: { tag: string; gzip?: Buffer } | undefined;
      app.get('/' + directory + '/' + name, async (request, reply) => {
        reply.header('Vary', 'Accept-Encoding');
        const encoding = encodingFor(
          request.headers.range
            ? 'identity'
            : request.headers['accept-encoding'],
        );
        if (!encoding) return reply.code(406).send();
        const packed = await readFile(join(location, file.name));
        const tag =
          '"' + createHash('sha256').update(packed).digest('base64url') + '"';
        const unpack = () =>
          decompress(packed, { maxOutputLength: 4 * 1024 * 1024 });
        let data: Buffer | undefined;
        if (checked?.tag !== tag) {
          data = await unpack();
          checked = { tag };
        }
        const current = checked;
        // Weak comparison is appropriate across equivalent HTTP codings.
        reply.header('Cache-Control', 'no-cache').header('ETag', 'W/' + tag);
        if (
          request.headers['if-none-match']
            ?.split(',')
            .some(
              (v) => v.trim() === '*' || v.trim().replace(/^W\//, '') === tag,
            )
        )
          return reply.code(304).send();
        reply.type(contentTypes[extension]);
        if (encoding === 'identity')
          return reply.send(data ?? (await unpack()));
        const body =
          encoding === 'br'
            ? packed
            : (current.gzip ??
              (await gzipBytes(data ?? (await unpack()), { level: 4 })));
        if (encoding === 'gzip' && body.length <= 256 * 1024)
          current.gzip = body;
        return reply.header('Content-Encoding', encoding).send(body);
      });
    }
  }
}
