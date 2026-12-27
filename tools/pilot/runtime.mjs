import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { engineDirectory, prepareGodotWeb } from '../build/godot-web.mjs';

export async function copyRuntime(root) {
  const directory = resolve(root, 'runtime/v1', engineDirectory);
  const files = await prepareGodotWeb();
  await mkdir(directory, { recursive: true });
  for (const [name, bytes] of files) {
    if (name === 'godot.wasm') {
      await writeFile(
        join(directory, name + '.gz'),
        await promisify(gzip)(bytes, { level: 6 }),
      );
    } else await writeFile(join(directory, name), bytes);
  }
}
