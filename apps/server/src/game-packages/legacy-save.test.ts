import { it, expect } from 'vitest';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { createService } from '../service';
import { rules, bot } from '../../../../games/uno';

it('rejects a pre-baseline SQLite directory and preserves every original file', async () => {
  const temporaryRoot = resolve(process.env.TABLEMAX_TEST_TMP_ROOT ?? 'tmp');
  mkdirSync(temporaryRoot, { recursive: true });
  const root = mkdtempSync(join(temporaryRoot, 'tablemax-legacy-save-'));
  try {
    const webDir = join(root, 'web');
    const dataDir = join(root, 'data');
    mkdirSync(webDir);
    mkdirSync(dataDir);
    writeFileSync(join(webDir, 'index.html'), '<html>fixture</html>');
    // Historical data without the new format/build identity, including side files.
    writeFileSync(
      join(dataDir, 'room.sqlite'),
      Buffer.from('SQLite format 3\0preserved original'),
    );
    writeFileSync(join(dataDir, 'room.sqlite-wal'), 'original wal');
    writeFileSync(join(dataDir, 'room.sqlite-shm'), 'original shm');
    const snapshot = () =>
      Object.fromEntries(
        readdirSync(dataDir).map((name) => [
          name,
          readFileSync(join(dataDir, name)).toString('hex'),
        ]),
      );
    const before = snapshot();
    await expect(
      createService(
        { host: '127.0.0.1', port: 0, dataDir, webDir },
        { rules, bot },
      ),
    ).rejects.toThrow();
    expect(snapshot()).toEqual(before);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
